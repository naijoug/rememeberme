import { storage } from 'wxt/utils/storage';
import { BackendError, backendClient, type BackendClient } from './backend-client';
import { VocabularyDB } from './vocabulary-db';
import { StorageService } from './storage';
import { isDefinition } from './definition-utils';
import { editStudy, type StudyCommand } from './study';
import { isEnglishWord } from './word-utils';
import { applyPractice, discardCorruptPractice, practiceKey, practiceView, readPractice, reconcileRecord } from './practice-store';
import { parsePracticeMessage } from './practice-handler';
import type { PracticeMessage, PracticeView } from '~/types/practice';
import type { ReviewMessage, ReviewView } from '~/types/review';
import { answerLocalReview, reviewAdmissions, reviewDay, reviewQueue, type ReviewAdmissions, type ReviewEntry } from './review-queue';
import { ACCOUNT_SYNC_ENABLED } from '~/config/backend';
import type { Definition, WordEntry } from '~/types';
import { MAX_BODY_BYTES, MAX_EVENTS, parseEntry, type WireEntry, type WireOperation, type WireEncounter, type OperationResult, type Json } from '../../../contracts/api-v1';

type Entry = ReviewEntry;
interface Pending {
  operation: WireOperation; dependsOn?: string; observedVersion?: number; versionFloor?: number;
  body?: string; epoch?: string; error?: string; retryAt?: number;
  admissionDay?: string;
}
interface Partition {
  admissions?: ReviewAdmissions;
  displayName?: string;
  schema: 2; entries: Entry[]; outbox: Pending[]; enabled: boolean; epoch?: string;
  cursor: number; boundary?: number; snapshot: boolean; history: string[]; failure?: string;
  original?: { json: string; digest: string };
  historyScan?: { entryId: string; version: number; after: string; events: RemoteEvent[] };
  archives?: { key: string; createdAt: number }[];
}
interface RemoteEvent { id: string; timestamp: number; definition: Definition; position: number; context?: string; url?: string }
interface Account {
  userId: string; deviceId: string; displayName?: string; epoch: string; syncCapabilities: string[];
  sourceRevision: number; syncContext: boolean; syncURLs: boolean;
  timezone?: string; reviewDay?: string; reviewAdmissionIds?: string[];
}
interface VocabularyScope { owner: string; generation: number }
export interface CloudStatus {
  accountWords?: number; downloading?: boolean;
  displayName?: string; notice?: string;
  connected: boolean; origin?: string; owner: string; enabled: boolean; pending: number; conflicts: number;
  failure?: string; localWords: number; archives: { key: string; createdAt: number }[];
}
export interface MigrationPreview {
  token: string; displayName: string; total: number; copy: number; skip: number;
  items: { word: string; count: number; histories: number; action: 'copy' | 'skip' }[];
}
const parser = new StorageService();
const emptyDefinition = (word: string): Definition => ({ word, phonetics: [], meanings: [] });
const normalized = (word: string) => word.trim().toLowerCase();
async function sha(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))).map(value => value.toString(16).padStart(2, '0')).join(''); }
const json = (value: unknown) => value as Json;
const fresh = (): Partition => ({ schema: 2, entries: [], outbox: [], enabled: false, cursor: 0, snapshot: true, history: [] });
const encoder = new TextEncoder();
const operationBytes = (operation: WireOperation) => encoder.encode(JSON.stringify(operation)).byteLength;
const versioned = new Set(['reset', 'delete', 'legacyMerge', 'edit', 'review']);
const reviewConflicts = new Set(['VERSION_CONFLICT', 'REVIEW_VERSION_CONFLICT', 'REVIEW_NOT_DUE', 'DAILY_NEW_LIMIT', 'ENTRY_DELETED', 'ENTRY_NOT_FOUND']);

// Settle one frozen request. A no-op or rejected grade consumes no version.
// Never rebase later writes upward across an unseen remote edit.
function settlePending(state: Partition, item: Pending, version: number) {
  const { operationId } = item.operation;
  state.outbox = state.outbox.filter(value => value.operation.operationId !== operationId);
  const descendants = new Set([operationId]);
  const predicted = (item.observedVersion ?? 0) + 1;
  for (const pending of state.outbox) {
    if (!pending.dependsOn || !descendants.has(pending.dependsOn)) continue;
    descendants.add(pending.operation.operationId);
    if (version <= predicted) {
      pending.observedVersion = Math.max(pending.versionFloor ?? 0, (pending.observedVersion ?? predicted) + version - predicted);
      if (versioned.has(pending.operation.kind)) pending.operation.baseVersion = pending.observedVersion;
    }
    if (pending.dependsOn === operationId) delete pending.dependsOn;
  }
  // A change page may have arrived while this write was pending, including a tombstone.
  const entry = state.entries.find(entry => entry.id === item.operation.entryId);
  if (entry?.base && !state.outbox.some(value => value.operation.entryId === entry.id)) {
    entry.value.count = entry.base.count ?? 0;
    entry.value.word = entry.base.word;
    entry.value.updatedAt = entry.base.updatedAtMs;
    entry.deleted = entry.base.deleted;
  }
}
function requireUploadSize(operation: WireOperation) {
  if (operationBytes(operation) > MAX_BODY_BYTES) throw new Error('This entry or history record is too large to sync. Keep it in local vocabulary or reduce its definition before copying or importing it into an account.');
}

export class CloudVocabulary {
  private queue: Promise<unknown> = Promise.resolve();
  private owner = 'anonymous';
  private generation = 0;
  private ready?: Promise<void>;
  private flight?: Promise<void>;
  private notice?: string;
  private previewSession = crypto.randomUUID();
  private boot = crypto.randomUUID();
  private practiceListeners = new Set<() => void>();
  onPracticeChange(listener: () => void) { this.practiceListeners.add(listener); return () => { this.practiceListeners.delete(listener); }; }
  private notifyPractice() { for (const listener of this.practiceListeners) { try { listener(); } catch { /* Observers cannot undo a commit. */ } } }
  constructor(private database = new VocabularyDB(), private client: BackendClient = backendClient, private allowAccountSelection = true) {}
  private serialize<T>(action: () => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => {
      const before = `${this.owner}:${this.generation}`;
      try { return await action(); }
      finally { if (before !== `${this.owner}:${this.generation}`) this.notifyPractice(); }
    });
    this.queue = result.catch(() => {}); return result;
  }
  private persist(key: string, value: unknown) { return this.persistMany([[key, value]]); }
  /** All vocabulary commit paths (including remote merges) clean practice copies atomically. */
  private async persistMany(values: [string, unknown][]): Promise<void> {
    const partitions = values.filter(([key, value]) => (key === 'anonymous' || key.startsWith('account:'))
      && value && typeof value === 'object' && 'schema' in value && value.schema === 2) as [string, Partition][];
    const changed = await this.database.update(partitions.map(([key]) => practiceKey(key)), stored => {
      const writes = [...values]; let changed = false;
      for (const [owner, state] of partitions) {
        const key = practiceKey(owner), raw = stored.get(key);
        if (raw == null) continue;
        // A damaged optional practice record must not prevent vocabulary deletion/sync.
        let r;
        try { r = readPractice(raw); } catch { writes.push([key, discardCorruptPractice(raw)]); changed = true; continue; }
        if (reconcileRecord(r, owner, state)) { writes.push([key, r]); changed = true; }
      }
      return { writes, result: changed };
    });
    if (changed || partitions.length) this.notifyPractice();
  }
  async practice(input: PracticeMessage): Promise<PracticeView> {
    const message = parsePracticeMessage(input);
    const digest = message.type === 'PRACTICE_COMMAND'
      ? await sha(JSON.stringify([message.owner, message.revision, message.action])) : '';
    return this.serialize(async () => {
      await this.initialize();
      const owner = this.owner, scope = `${this.boot}:${this.generation}`;
      if (message.type === 'PRACTICE_COMMAND' && (message.owner !== owner || message.scope !== scope)) throw new Error('The vocabulary or background changed. Reconnect before continuing practice.');
      const key = practiceKey(owner);
      const result = await this.database.update([owner, key], stored => {
        const state = stored.get(owner) as Partition;
        if (!state || state.schema !== 2) throw new Error('Vocabulary is unavailable.');
        const raw = stored.get(key);
        let record, corrupt = false;
        try { record = readPractice(raw); }
        catch { record = discardCorruptPractice(raw); corrupt = true; }
        if (corrupt && (message.type === 'PRACTICE_GET' || message.action.kind !== 'clear')) {
          return { writes: [], result: {
            view: { ...practiceView(record, owner, scope, state), corrupt: true,
              blocked: 'Practice progress is damaged. Clear practice records to start again; your vocabulary is unchanged.' },
            changed: false, error: message.type === 'PRACTICE_COMMAND' ? 'Clear the damaged practice records before starting again.' : undefined,
          } };
        }
        const before = record.revision;
        reconcileRecord(record, owner, state);
        let error: string | undefined;
        if (message.type === 'PRACTICE_COMMAND') {
          try { applyPractice(record, owner, state, message, digest); }
          catch (cause) { error = cause instanceof Error ? cause.message : 'Practice could not be saved.'; }
        }
        return { writes: record.revision !== before ? [[key, record] as [string, unknown]] : [],
          result: { view: practiceView(record, owner, scope, state), changed: before !== record.revision, error } };
      });
      if (result.changed) this.notifyPractice();
      if (result.error) throw new Error(result.error);
      return result.view;
    });
  }
  async review(message: ReviewMessage): Promise<ReviewView> {
    const view = await this.serialize(async () => {
      await this.initialize();
      const owner = this.owner, scope = `${this.boot}:${this.generation}`;
      const account = owner !== 'anonymous';
      const result = await this.database.update<ReviewView>([owner], stored => {
        const state = stored.get(owner) as Partition;
        if (state?.schema !== 2) throw new Error('Vocabulary is unavailable.');
        const now = Date.now();
        const day = reviewDay(now, state.admissions?.timezone);
        const admissions: ReviewAdmissions = state.admissions?.day === day ? state.admissions : { day, ids: [] };
        const queue = (): ReviewView => {
          if (account && (!state.enabled || state.snapshot || state.boundary !== undefined || state.history.length
            || !state.epoch || state.admissions?.day !== day || state.failure === 'SYNC_EPOCH_CHANGED')) {
            return { scope, dueCount: 0, newCount: 0, blocked: '请先在设置中完成账号同步，再开始复习。' };
          }
          const pending = new Set(state.outbox.map(item => item.operation.entryId));
          const view = reviewQueue(state.entries, scope, now, admissions, pending, account,
            message.type === 'REVIEW_RETRY' ? message : undefined);
          if (!view.card && pending.size) view.blocked = '部分单词正在等待同步，请稍后重新加载。';
          return view;
        };
        const current = queue();
        if (message.type !== 'REVIEW_ANSWER') return { writes: [], result: current };
        const card = current.card;
        if (!card || message.scope !== scope || card.entryId !== message.entryId || card.version !== message.version) {
          throw new Error('The review queue changed. Refresh before answering.');
        }
        const entry = state.entries.find(item => item.id === card.entryId)!;
        const eventId = crypto.randomUUID();
        if (card.isNew) admissions.ids.push(eventId);
        state.admissions = admissions;
        if (account) {
          this.add(state, { operationId: eventId, entryId: entry.id, kind: 'review',
            payload: { event: { id: eventId, result: message.result, answeredAtMs: now,
              baseReviewVersion: card.version, algorithmVersion: 'review-v1' } } });
          if (card.isNew) state.outbox.at(-1)!.admissionDay = day;
        } else {
          answerLocalReview(entry, message.result, now);
        }
        return { writes: [[owner, state]], result: queue() };
      });
      if (message.type === 'REVIEW_ANSWER') this.notifyPractice();
      return { result, sync: account && message.type === 'REVIEW_ANSWER' };
    });
    if (!view.sync) return view.result;
    // Network work runs outside the repository lock. The frozen outbox owns uncertain writes.
    await this.synchronize();
    return this.review({ type: 'REVIEW_GET' });
  }
  private async initialize() {
    await (this.ready ??= (async () => {
      if (!(await this.database.read('anonymous'))) {
        const words = await storage.getItem<WordEntry[]>('local:words') ?? [];
        const original = JSON.stringify(words), digest = await sha(original);
        const validated = parser.parseImportedWords(original);
        const state = fresh(); state.original = { json: original, digest };
        for (const [index, value] of validated.entries()) state.entries.push({
          id: 'entry:' + await sha(JSON.stringify(['legacy-entry-v1', digest, index])), value, deleted: false,
          events: await Promise.all(value.history.map((_, position) => sha(JSON.stringify(['legacy-encounter-v1', digest, index, position])).then(value => 'encounter:' + value))),
        });
        await this.database.initialize('anonymous', state);
      }
      const selected = await this.database.read<string>('selected');
      const connection = await this.client.current();
      const expected = connection ? 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId : undefined;
      if (this.allowAccountSelection && selected && selected === expected) this.owner = selected;
    })().catch(error => {
      this.ready = undefined;
      throw error;
    }));
  }
  private async state(owner?: string): Promise<Partition> {
    await this.initialize();
    const state = await this.database.read<Partition>(owner ?? this.owner) ?? fresh();
    if (state.schema !== 2 || !Array.isArray(state.entries) || !Array.isArray(state.outbox)
      || !Array.isArray(state.history) || typeof state.enabled !== 'boolean' || typeof state.snapshot !== 'boolean'
      || !Number.isSafeInteger(state.cursor) || state.cursor < 0) throw new Error('Unsupported or damaged vocabulary partition. The original data was retained.');
    return state;
  }
  private add(state: Partition, operation: WireOperation) {
    if (this.owner === 'anonymous') return;
    const predecessor = state.outbox.filter(item => item.operation.entryId === operation.entryId).at(-1);
    const versionFloor = predecessor?.versionFloor ?? state.entries.find(entry => entry.id === operation.entryId)?.base?.version ?? 0;
    const observedVersion = predecessor ? (predecessor.observedVersion ?? versionFloor) + 1 : versionFloor;
    if (versioned.has(operation.kind)) operation.baseVersion = observedVersion;
    requireUploadSize(operation);
    state.outbox.push({ operation, observedVersion, versionFloor,
      ...(predecessor ? { dependsOn: predecessor.operation.operationId } : {}) });
  }
  private addHistory(state: Partition, entryId: string, events: WireEncounter[]) {
    if (this.owner === 'anonymous') return;
    const chunk = (values: WireEncounter[]): WireOperation => ({ operationId: crypto.randomUUID(), entryId, kind: 'importHistory', payload: { events: json(values) } });
    let operation = chunk([]), values: WireEncounter[] = [];
    for (const event of events) {
      const candidate = { ...operation, payload: { events: json([...values, event]) } };
      if (values.length === MAX_EVENTS || operationBytes(candidate) > MAX_BODY_BYTES) {
        if (values.length) this.add(state, operation);
        values = [event]; operation = chunk(values);
        // Reject a single oversize event before any entries/outbox are published.
        requireUploadSize(operation);
      } else { values.push(event); operation = candidate; }
    }
    if (values.length) this.add(state, operation);
  }
  async dueWords(): Promise<string[]> {
    return this.serialize(async () => {
      const state = await this.state();
      const account = this.owner !== 'anonymous';
      if (account && (!state.enabled || state.snapshot || state.failure === 'SYNC_EPOCH_CHANGED')) return [];
      const pending = new Set(state.outbox.map(item => item.operation.entryId));
      const now = Date.now();
      const words = new Set<string>();
      for (const entry of state.entries) {
        if (entry.deleted || entry.base?.deleted || pending.has(entry.id)) continue;
        const schedule = account ? entry.base?.review : entry.localReview?.schedule;
        const word = entry.value.word;
        if (schedule && schedule.dueAtMs <= now && word.length <= 500 && isEnglishWord(word)) words.add(normalized(word));
      }
      return [...words];
    });
  }
  async changeStudy(command: StudyCommand): Promise<void> {
    await this.serialize(async () => {
      const state = await this.state();
      if (command.scope !== `${this.boot}:${this.generation}`) throw new Error('Reopen this word after changing vocabulary.');
      editStudy(state.entries, command);
      await this.persist(this.owner, state);
    });
  }
  async getAllWords(includeStudy = false): Promise<WordEntry[]> {
    return this.serialize(async () => {
      const state = await this.state();
      return state.entries.filter(entry => !entry.deleted).map(entry => ({
        ...structuredClone(entry.value), id: entry.id,
          owner: includeStudy ? this.owner : undefined,
          study: includeStudy ? {
            scope: `${this.boot}:${this.generation}`, events: entry.events, senses: entry.preferences?.senses ?? {},
            linked: entry.preferences?.linked ?? [], pinned: entry.preferences?.pinned,
            sentences: entry.preferences?.sentences,
          } : undefined,
          currentDefinition: state.outbox.filter(item => item.operation.entryId === entry.id
            && ['create', 'seed', 'edit', 'legacyMerge'].includes(item.operation.kind))
            .at(-1)?.operation.payload.definition ?? entry.base?.definition,
          countKnown: entry.base?.count !== null || entry.value.count !== 0
            || state.outbox.some(item => item.operation.entryId === entry.id && ['reset', 'legacyMerge'].includes(item.operation.kind)),
      } as WordEntry));
    });
  }
  async getWord(word: string): Promise<WordEntry | null> {
    const words = await this.getAllWords();
    const exact = words.find(entry => entry.id === word); if (exact) return exact;
    const matches = words.filter(entry => entry.word.toLowerCase() === word.trim().toLowerCase());
    if (matches.length > 1) throw new Error('This account has separate copies of this word. Choose one in the vocabulary popup.');
    return matches[0] ?? null;
  }
  async captureWriter(): Promise<Pick<CloudVocabulary, 'saveWord'>> {
    return this.serialize(async () => {
      await this.initialize();
      const scope = { owner: this.owner, generation: this.generation };
      return { saveWord: (word, definition, context, url, recordedAt = Date.now()) => this.saveScopedWord(word, definition, context, url, recordedAt, scope) };
    });
  }
  async saveWord(word: string, definition: Definition, context: string, url: string, recordedAt = Date.now()): Promise<WordEntry> {
    return this.saveScopedWord(word, definition, context, url, recordedAt);
  }
  private async saveScopedWord(word: string, definition: Definition, context: string, url: string, recordedAt: number, scope?: VocabularyScope): Promise<WordEntry> {
    return this.serialize(async () => {
      const state = await this.state(); const key = normalized(word);
      if (scope && (scope.owner !== this.owner || scope.generation !== this.generation)) throw new Error('The selected vocabulary changed. Please record the word again.');
      if (state.entries.filter(entry => !entry.deleted && normalized(entry.value.word) === key).length > 1) {
        throw new Error('This account has separate copies of this word. Choose a copy in the macOS client before recording.');
      }
      let entry = state.entries.find(entry => !entry.deleted && normalized(entry.value.word) === key);
      if (!entry) {
        entry = { id: crypto.randomUUID(), events: [], deleted: false, value: { word: key, count: 0, history: [], createdAt: recordedAt, updatedAt: recordedAt } };
        state.entries.push(entry);
        this.add(state, { operationId: crypto.randomUUID(), entryId: entry.id, kind: 'create',
          payload: { word: key, kind: 'word', count: 0, definition: json(definition), notes: '', createdAtMs: recordedAt, updatedAtMs: recordedAt } });
      }
      const count = entry.value.count + 1;
      if (!Number.isFinite(count) || count <= entry.value.count) throw new Error('This count cannot be incremented without losing precision.');
      const event = crypto.randomUUID();
      entry.value.count = count; entry.value.updatedAt = recordedAt;
      entry.value.history.push({ timestamp: recordedAt, definition, context, url }); entry.events.push(event);
      this.add(state, { operationId: crypto.randomUUID(), entryId: entry.id, kind: 'record',
        payload: { event: { id: event, timestamp: recordedAt, definition: json(definition) } } });
      await this.persist(this.owner, state);
      return structuredClone(entry.value);
    });
  }
  async deleteWord(word: string) { return this.mutate(word, 'delete'); }
  async resetCount(word: string) { return this.mutate(word, 'reset'); }
  private async mutate(word: string, kind: 'delete' | 'reset') {
    return this.serialize(async () => {
      const state = await this.state();
      const matches = state.entries.filter(entry => !entry.deleted && (entry.id === word || normalized(entry.value.word) === normalized(word)));
      if (matches.length > 1) throw new Error('Choose the specific word copy in the vocabulary popup.');
      const entry = matches[0];
      if (!entry) throw new Error('Word not found.');
      if (kind === 'delete') entry.deleted = true; else entry.value.count = 0;
      entry.value.updatedAt = Date.now();
      this.add(state, { operationId: crypto.randomUUID(), entryId: entry.id, kind, payload: {} });
      await this.persist(this.owner, state);
    });
  }
  async exportData(): Promise<string> {
    return this.serialize(async () => JSON.stringify((await this.state()).entries.filter(entry => !entry.deleted).map(entry => entry.value), null, 2));
  }
  async importData(data: string): Promise<void> {
    const imported = parser.parseImportedWords(data);
    return this.serialize(async () => {
      const state = await this.state();
      for (const value of imported) {
        if (state.entries.filter(entry => !entry.deleted && normalized(entry.value.word) === value.word).length > 1) throw new Error('Import has multiple account word copies; resolve them in the macOS client first.');
        let entry = state.entries.find(entry => !entry.deleted && normalized(entry.value.word) === value.word);
        const merging = Boolean(entry);
        if (entry) {
          const count = entry.value.count + value.count;
          if (!Number.isFinite(count)) throw new Error('Imported count exceeds the supported range.');
          entry.value.count = count; entry.value.updatedAt = Date.now();
          this.add(state, { operationId: crypto.randomUUID(), entryId: entry.id, kind: 'legacyMerge',
            payload: { countDelta: value.count, definition: json(value.history.at(-1)?.definition ?? emptyDefinition(value.word)) } });
        } else {
          entry = { id: crypto.randomUUID(), events: [], deleted: false, value: { ...value, history: [] } };
          state.entries.push(entry);
          this.add(state, { operationId: crypto.randomUUID(), entryId: entry.id, kind: 'create', payload: {
            word: value.word, kind: 'word', count: value.count, definition: json(value.history.at(-1)?.definition ?? emptyDefinition(value.word)),
            notes: '', createdAtMs: value.createdAt, updatedAtMs: value.updatedAt,
          } });
        }
        const events = value.history.map(record => {
          const id = crypto.randomUUID(); entry!.events.push(id); entry!.value.history.push(record);
          return { id, timestamp: record.timestamp, definition: json(record.definition) };
        });
        this.addHistory(state, entry.id, events);
        if (merging) {
          const retained = entry.value.history.map((record, index) => ({ record, event: entry!.events[index] })).sort((a, b) => a.record.timestamp - b.record.timestamp);
          entry.value.history = retained.map(value => value.record); entry.events = retained.map(value => value.event);
        }
      }
      await this.persist(this.owner, state);
    });
  }
  async status(): Promise<CloudStatus> {
    return this.serialize(async () => {
      const state = await this.state(), connection = await this.client.current();
      const account = connection ? await this.state('account:' + await sha(connection.origin) + ':' + connection.credentials.userId) : undefined;
      return { connected: Boolean(connection), origin: connection?.origin, owner: this.owner, enabled: state.enabled,
        accountWords: account?.entries.filter(entry => !entry.deleted).length ?? 0,
        downloading: Boolean(account && (account.snapshot || account.boundary !== undefined || account.history.length)),
        displayName: account?.displayName, notice: this.notice,
        pending: state.outbox.length, conflicts: state.outbox.filter(item => item.error).length, failure: state.failure,
        localWords: (await this.state('anonymous')).entries.filter(entry => !entry.deleted).length, archives: state.archives ?? [] };
    });
  }
  async connect(origin: string): Promise<void> {
    await this.pause(); await this.serialize(async () => { this.generation++; }); await this.client.signIn(origin);
    this.notice = undefined;
    const connection = await this.client.current();
    const profile = await this.client.request<Account>('/api/v1/me');
    if (!connection || profile.userId !== connection.credentials.userId || profile.deviceId !== connection.credentials.deviceId
      || typeof profile.displayName !== 'string' || !profile.displayName || profile.displayName.length > 100) throw new Error('Could not verify the GitHub account. Retry sync to finish signing in.');
    await this.serialize(async () => {
      const current = await this.client.current();
      if (current?.credentials.userId !== connection.credentials.userId || current.origin !== connection.origin) throw new Error('Account connection changed.');
      const owner = 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId;
      const state = await this.state(owner); state.displayName = profile.displayName; await this.persist(owner, state);
    });
    await this.activateAccount();
  }
  async activateAccount(): Promise<void> {
    // Login selects the account and enables transport; anonymous words remain
    // untouched until a separate, reviewed import is confirmed.
    if (this.flight) await this.flight.catch(() => {});
    await this.openAccount(false, false, true);
  }
  async restoreAccountView(): Promise<void> {
    const connection = await this.client.current();
    if (!this.allowAccountSelection || !connection) return;
    const expected = 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId;
    const owner = await this.serialize(async () => { await this.initialize(); return this.owner; });
    if (owner !== expected) await this.activateAccount();
    else await this.synchronize(); // An explicit pause or recovery pause survives reopening.
  }
  async pause(): Promise<void> {
    await this.serialize(async () => { const state = await this.state(); state.enabled = false; await this.persist(this.owner, state); });
  }
  async disconnect(): Promise<void> {
    await this.pause(); await this.serialize(async () => { this.generation++; });
    const revoked = await this.client.disconnect();
    this.notice = revoked ? 'Signed out. Local vocabulary is retained.'
      : 'Disconnected on this device. Server revocation could not be confirmed; reconnect when online to manage your devices.';
    await this.serialize(async () => { await this.persist('selected', 'anonymous'); this.owner = 'anonymous'; });
  }
  async openAccount(copyLocal = false, pauseSync = false, enableSync = false): Promise<void> {
    const connection = await this.client.current(); if (!connection) throw new Error('Connect an account first.');
    const owner = 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId;
    await this.serialize(async () => {
      await this.initialize();
      const current = await this.client.current();
      if (current?.origin !== connection.origin || current.credentials.userId !== connection.credentials.userId) throw new Error('Account connection changed.');
      if (this.owner !== owner) {
        const previous = await this.state(); previous.enabled = false; await this.persist(this.owner, previous);
      }
      const account = await this.database.initialize(owner, fresh());
      const blocked = enableSync && (account.failure === 'SYNC_EPOCH_CHANGED' || account.outbox.some(item => item.error));
      if (enableSync) {
        account.enabled = !blocked;
      }
      if (pauseSync) account.enabled = false;
      await this.persistMany([[owner, account], ['selected', owner]]);
      if (this.owner !== owner) { this.owner = owner; this.generation++; }
      if (blocked) throw new Error('Resolve account conflicts before resuming sync.');
    });
    await this.synchronize(!enableSync);
    if (copyLocal) await this.serialize(async () => {
      const state = await this.state(), local = await this.state('anonymous');
      if (state.snapshot || state.boundary !== undefined || state.history.length) throw new Error('The account is still downloading. Open the account again to continue before copying local vocabulary.');
      if (state.outbox.length) throw new Error('Complete or resolve pending account changes before copying local vocabulary.');
      const collisions = local.entries.filter(entry => !entry.deleted && state.entries.some(remote => remote.id === entry.id || (!remote.deleted && normalized(remote.value.word) === normalized(entry.value.word))));
      if (collisions.length) throw new Error(`${collisions.length} local words already exist in this account. Export the local vocabulary and use an explicit import to add its counts.`);
      await this.copyEntries(state, local, local.entries.filter(entry => !entry.deleted));
      await this.persist(this.owner, state);
    });
  }
  private async copyEntries(state: Partition, local: Partition, sources: Entry[]) {
    const currentJSON = JSON.stringify(local.entries.filter(entry => !entry.deleted).map(entry => entry.value));
    const baseline = local.original && JSON.stringify(parser.parseImportedWords(local.original.json)) === currentJSON;
    const digest = baseline ? local.original!.digest : await sha(currentJSON);
    for (const source of sources) {
      const entry = structuredClone(source);
      delete entry.base;
      delete entry.preferences;
      delete entry.localReview;
      state.entries.push(entry);
      this.add(state, { operationId: baseline ? 'seed:' + await sha(JSON.stringify(['legacy-seed-v1', digest, entry.value.word])) : crypto.randomUUID(),
        entryId: entry.id, kind: baseline ? 'seed' : 'create', payload: { word: entry.value.word, kind: 'word', count: entry.value.count,
          definition: json(entry.value.history.at(-1)?.definition ?? emptyDefinition(entry.value.word)), notes: '',
          createdAtMs: entry.value.createdAt, updatedAtMs: entry.value.updatedAt, ...(baseline ? { sourceDigest: digest } : {}) } });
      const events = entry.value.history.map((record, index) => ({ id: entry.events[index], timestamp: record.timestamp, definition: json(record.definition) }));
      this.addHistory(state, entry.id, events);
    }
  }
  private async migrationPreview(state: Partition, local: Partition): Promise<MigrationPreview> {
    if (this.owner === 'anonymous' || !state.displayName) throw new Error('Open your account and verify its GitHub username before copying.');
    if (state.snapshot || state.boundary !== undefined || state.history.length) throw new Error('Wait for the account download to finish, then preview again.');
    if (state.outbox.length) throw new Error('Complete or resolve pending account changes before copying local vocabulary.');
    const items = local.entries.filter(entry => !entry.deleted).map(entry => ({
      word: entry.value.word, count: entry.value.count, histories: entry.value.history.length,
      action: state.entries.some(remote => remote.id === entry.id || (!remote.deleted && normalized(remote.value.word) === normalized(entry.value.word)))
        ? 'skip' as const : 'copy' as const,
    }));
    const token = await sha(JSON.stringify([this.previewSession, this.generation, this.owner, state, local]));
    const copy = items.filter(item => item.action === 'copy').length;
    return { token, displayName: state.displayName, total: items.length, copy, skip: items.length - copy, items };
  }
  async previewLocalMigration(): Promise<MigrationPreview> {
    if (this.flight) await this.flight.catch(() => {});
    await this.openAccount(false);
    return this.serialize(async () => this.migrationPreview(await this.state(), await this.state('anonymous')));
  }
  async confirmLocalMigration(token: string): Promise<void> {
    const connection = await this.client.current();
    const expected = connection ? 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId : '';
    await this.serialize(async () => {
      if (this.owner !== expected) throw new Error('Account changed. Preview the migration again.');
      const state = await this.state(), local = await this.state('anonymous');
      const preview = await this.migrationPreview(state, local);
      if (token !== preview.token) throw new Error('Vocabulary or account changed. Preview the migration again.');
      if (!preview.copy) throw new Error('No new local words to copy. Existing account words will be skipped.');
      const sources = local.entries.filter(entry => !entry.deleted && !state.entries.some(remote =>
        remote.id === entry.id || (!remote.deleted && normalized(remote.value.word) === normalized(entry.value.word))));
      await this.copyEntries(state, local, sources);
      await this.persist(this.owner, state);
    });
    await this.synchronize();
  }
  async useLocal(): Promise<void> {
    await this.pause();
    await this.serialize(async () => {
      await this.persist('selected', 'anonymous');
      if (this.owner !== 'anonymous') { this.owner = 'anonymous'; this.generation++; }
    });
  }
  async archiveAndReloadCloud(): Promise<void> {
    await this.pause();
    if (this.flight) await this.flight.catch(() => {});
    const connection = await this.client.current();
    if (!connection) throw new Error('Connect your backend account first.');
    const owner = 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId;
    const account = await this.client.request<Account>('/api/v1/me');
    if (account.userId !== connection.credentials.userId || account.deviceId !== connection.credentials.deviceId
      || typeof account.epoch !== 'string' || !account.epoch) throw new Error('Invalid account identity.');
    await this.serialize(async () => {
      if (this.owner !== owner) throw new Error('Open the connected account before recovery.');
      const previous = await this.state(owner), next = fresh();
      const archive = { key: 'recovery:' + owner + ':' + crypto.randomUUID(), createdAt: Date.now() };
      next.epoch = account.epoch; next.archives = [...previous.archives ?? [], archive];
      // Preserve vocabulary and frozen requests in the same commit as the new checkpoint.
      await this.persistMany([[archive.key, previous], [owner, next]]);
      this.generation++;
    });
    await this.synchronize(true);
  }
  async exportArchive(key: string): Promise<string> {
    return this.serialize(async () => {
      const current = await this.state();
      if (!current.archives?.some(archive => archive.key === key)) throw new Error('This recovery copy belongs to a different account.');
      const archived = await this.database.read<Partition>(key);
      if (!archived) throw new Error('Recovery copy is unavailable.');
      return JSON.stringify(archived.entries.filter(entry => !entry.deleted).map(entry => entry.value), null, 2);
    });
  }
  async setEnabled(enabled: boolean): Promise<void> {
    const connection = await this.client.current();
    const expected = connection ? 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId : '';
    await this.serialize(async () => {
      const state = await this.state();
      if (enabled && (this.owner !== expected || state.failure === 'SYNC_EPOCH_CHANGED' || state.outbox.some(item => item.error))) throw new Error('Open your account and resolve conflicts before enabling sync.');
      state.enabled = enabled; await this.persist(this.owner, state);
    });
    if (enabled) await this.synchronize();
  }
  async synchronize(readOnly = false): Promise<void> {
    if (this.flight) return this.flight;
    this.flight = this.perform(readOnly).catch(async error => {
      if (error instanceof ReviewConflict) await this.perform(true);
      throw error;
    }).finally(() => { this.flight = undefined; });
    return this.flight;
  }
  private async perform(readOnly: boolean): Promise<void> {
    await this.initialize();
    const owner = this.owner, connection = await this.client.current();
    if (!connection || owner === 'anonymous' || owner !== 'account:' + await sha(connection.origin) + ':' + connection.credentials.userId) return;
    if (!readOnly && !(await this.serialize(() => this.state(owner))).enabled) return;
    let account: Account;
    try { account = await this.client.request<Account>('/api/v1/me'); }
    catch (error) {
      await this.serialize(async () => {
        const state = await this.state(owner);
        if (state.failure !== 'SYNC_EPOCH_CHANGED') state.failure = error instanceof Error ? error.message : 'Synchronization failed.';
        await this.persist(owner, state);
      });
      throw error;
    }
    if (account.userId !== connection.credentials.userId || account.deviceId !== connection.credentials.deviceId
      || !Array.isArray(account.syncCapabilities) || !['history-order-v1', 'history-version-v1', 'explicit-lifecycles-v1', 'translation-source-v2'].every(value => account.syncCapabilities.includes(value))) throw new Error('Update the backend to support this client.');
    await this.serialize(async () => {
      const state = await this.state(owner);
      if (state.epoch && state.epoch !== account.epoch) {
        state.enabled = false; state.failure = 'SYNC_EPOCH_CHANGED'; await this.persist(owner, state);
        throw new Error('The server was restored. Your local data and queue are retained; restore requires review.');
      }
      state.epoch = account.epoch; state.failure = undefined;
      const admissions = reviewAdmissions(account.timezone, account.reviewDay, account.reviewAdmissionIds);
      if (admissions) {
        const pending = state.outbox.filter(item => item.admissionDay === admissions.day);
        admissions.ids = [...new Set([...admissions.ids, ...pending.map(item => item.operation.operationId)])];
      }
      state.admissions = admissions;
      if (typeof account.displayName === 'string' && account.displayName.length > 0 && account.displayName.length <= 100) state.displayName = account.displayName;
      await this.persist(owner, state);
    });
    try {
      for (let index = 0; index < 20 && this.owner === owner; index++) {
        const state = await this.serialize(() => this.state(owner));
        const path = `/api/v1/sync/${state.snapshot ? 'snapshot' : 'changes'}?epoch=${encodeURIComponent(account.epoch)}&after=${state.cursor}&limit=50`
          + (state.boundary !== undefined ? '&boundary=' + state.boundary : '');
        const page = await this.client.request<{ epoch: string; boundary: number; nextCursor: number; hasMore: boolean; changes: { entry: WireEntry; sequence: number }[] }>(path);
        if (page.epoch !== account.epoch || !Number.isSafeInteger(page.boundary) || page.boundary < state.cursor
          || !Number.isSafeInteger(page.nextCursor) || page.nextCursor < state.cursor || page.nextCursor > page.boundary
          || (state.boundary !== undefined && page.boundary !== state.boundary) || !Array.isArray(page.changes) || page.changes.length > 50
          || (page.hasMore && page.nextCursor <= state.cursor)) throw new Error('Invalid synchronization page.');
        let previousSequence = state.cursor;
        for (const change of page.changes) {
          if (!change || !Number.isSafeInteger(change.sequence) || change.sequence <= previousSequence
            || change.sequence > page.nextCursor) throw new Error('Invalid synchronization sequence.');
          previousSequence = change.sequence;
        }
        const entries = page.changes.map(change => parseEntry(change.entry));
        await this.serialize(async () => {
          if (this.owner !== owner) return;
          const latest = await this.state(owner);
          for (const remote of entries) {
            let entry = latest.entries.find(entry => entry.id === remote.id);
            if (!entry) { entry = { id: remote.id, deleted: remote.deleted, events: [], value: {
              word: remote.word, count: remote.count ?? 0, history: [], createdAt: remote.createdAtMs, updatedAt: remote.updatedAtMs,
            } }; latest.entries.push(entry); }
            const pending = latest.outbox.some(item => item.operation.entryId === remote.id);
            entry.base = remote;
            if (!pending) { entry.deleted = remote.deleted; entry.value.word = remote.word; entry.value.count = remote.count ?? 0; entry.value.updatedAt = remote.updatedAtMs; }
            if (!latest.history.includes(remote.id)) latest.history.push(remote.id);
          }
          latest.cursor = page.nextCursor; latest.boundary = page.hasMore ? page.boundary : undefined;
          if (!page.hasMore) latest.snapshot = false;
          await this.persist(owner, latest);
        });
        if (!page.hasMore) break;
      }
      for (let index = 0; index < 10 && this.owner === owner; index++) {
        const state = await this.serialize(() => this.state(owner));
        const id = state.history[0]; if (!id) break;
        const entry = state.entries.find(entry => entry.id === id)!;
        if (!entry.base) throw new Error('Missing synchronization history base.');
        const scan = state.historyScan?.entryId === id && state.historyScan.version === entry.base.version ? state.historyScan
          : { entryId: id, version: entry.base.version, after: '', events: [] as RemoteEvent[] };
        const path = `/api/v1/entries/${encodeURIComponent(id)}/history?version=${entry.base.version}&limit=25&after=${encodeURIComponent(scan.after)}`;
        const page = await this.client.request<{ entryVersion: number; events: RemoteEvent[]; hasMore: boolean; nextCursor: string }>(path, 'GET', undefined, account.epoch);
          if (page.entryVersion !== entry.base.version || !Array.isArray(page.events) || page.events.length > 25
            || page.events.some(event => !event || typeof event.id !== 'string' || !Number.isSafeInteger(event.position) || event.position < 1
              || !Number.isFinite(event.timestamp) || event.timestamp < 0 || !isDefinition(event.definition))
            || page.events.some(event => (event.context != null && typeof event.context !== 'string')
              || (event.url != null && typeof event.url !== 'string'))
            || (page.hasMore && (!page.nextCursor || page.nextCursor === scan.after))) throw new Error('Invalid history page.');
        const events = [...scan.events, ...page.events];
        if (new Set(events.map(event => event.id)).size !== events.length || new Set(events.map(event => event.position)).size !== events.length) throw new Error('Duplicate history identity.');
        if (page.hasMore) {
          await this.serialize(async () => {
            const current = await this.state(owner);
            current.historyScan = { ...scan, after: page.nextCursor, events };
            await this.persist(owner, current);
          });
          continue;
        }
        events.sort(entry.base.historyOrdering === 'timestamp' ? (a, b) => a.timestamp - b.timestamp || a.position - b.position : (a, b) => a.position - b.position);
        await this.serialize(async () => {
          if (this.owner !== owner) return;
          const state = await this.state(owner), current = state.entries.find(entry => entry.id === id)!;
          const byID = new Map(current.events.map((id, index) => [id, current.value.history[index]]));
          const records = events.map(event => {
            const local = byID.get(event.id);
            return local ?? { timestamp: event.timestamp, definition: event.definition, context: event.context ?? '', url: event.url ?? '' };
          });
          const remoteIDs = new Set(events.map(event => event.id));
          for (const [id, record] of byID) if (!remoteIDs.has(id)) { events.push({ id, ...record, position: 0 }); records.push(record); }
          current.events = events.map(event => event.id); current.value.history = records; state.history = state.history.filter(value => value !== id);
          delete state.historyScan;
          await this.persist(owner, state);
        });
      }
      if (readOnly) return;
      for (let index = 0; index < 50 && this.owner === owner; index++) {
        const item = await this.serialize(async () => {
          const state = await this.state(owner);
          if (!state.enabled || state.snapshot || state.boundary !== undefined || state.history.length) return undefined;
          const item = state.outbox[0]; if (!item || item.error || (item.retryAt ?? 0) > Date.now()) return undefined;
          if (!item.body) {
            const operation = structuredClone(item.operation);
            if (versioned.has(operation.kind)) {
              if (item.dependsOn || operation.baseVersion === undefined) throw new Error('The predecessor has not established this change’s version.');
            }
            item.body = JSON.stringify(operation); item.epoch = account.epoch;
            await this.persist(owner, state);
          }
          return structuredClone(item);
        });
        if (!item) break;
        let result: OperationResult;
        try { result = await this.client.request<OperationResult>('/api/v1/sync/operations', 'POST', undefined, item.epoch, item.body); }
        catch (error) {
          if (item.operation.kind === 'review' && error instanceof BackendError && reviewConflicts.has(error.code)) {
            await this.serialize(async () => {
              const state = await this.state(owner);
              settlePending(state, item, item.observedVersion!);
              delete state.admissions;
              await this.persist(owner, state);
            });
            throw new ReviewConflict('Review changed on another device or the daily limit was reached. Refresh the queue.');
          }
          await this.serialize(async () => {
            const state = await this.state(owner), current = state.outbox.find(value => value.operation.operationId === item.operation.operationId);
            if (current) {
              if (error instanceof BackendError && !error.retryable) { current.error = error.code; state.enabled = false; }
              else current.retryAt = Date.now() + 30_000;
            }
            state.failure = error instanceof Error ? error.message : 'Synchronization failed.';
            await this.persist(owner, state);
          });
          throw error;
        }
        const remote = parseEntry(result.entry);
        if (result.operationId !== item.operation.operationId || remote.id !== item.operation.entryId || result.status !== 'applied') throw new Error('Invalid operation acknowledgment.');
        await this.serialize(async () => {
          const state = await this.state(owner), entry = state.entries.find(entry => entry.id === remote.id)!;
          // A retried operation may return a receipt older than the last change page.
          if (!entry.base || remote.version >= entry.base.version) entry.base = remote;
          settlePending(state, item, remote.version);
          await this.persist(owner, state);
        });
      }
    } catch (error) {
      await this.serialize(async () => {
        const state = await this.state(owner); state.failure = error instanceof Error ? error.message : 'Synchronization failed.';
        if (error instanceof BackendError && error.code === 'SYNC_EPOCH_CHANGED') { state.enabled = false; state.failure = error.code; }
        await this.persist(owner, state);
      });
      throw error;
    }
  }
}
class ReviewConflict extends Error {}
export const cloudVocabulary = new CloudVocabulary(undefined, undefined, ACCOUNT_SYNC_ENABLED);
