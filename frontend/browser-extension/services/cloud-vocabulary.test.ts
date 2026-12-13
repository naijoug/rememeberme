import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { VocabularyDB } from './vocabulary-db';
import { CloudVocabulary } from './cloud-vocabulary';
import type { BackendClient, Connection } from './backend-client';
import { BackendError } from './backend-client';
import { handleContextMenuClick } from './context-menu-handler';
import { MAX_BODY_BYTES, MAX_EVENTS, nextReview, parseOperation, type WireEntry } from '../../../contracts/api-v1';
import { reviewDay } from './review-queue';
import type { ReviewView, ReviewMessage } from '~/types/review';
const local = vi.hoisted(() => ({ values: new Map<string, unknown>() }));
vi.mock('wxt/utils/storage', () => ({ storage: {
  getItem: async (key: string) => structuredClone(local.values.get(key) ?? null),
  setItem: async (key: string, value: unknown) => { local.values.set(key, structuredClone(value)); },
} }));
const definition = { word: 'synthetic', phonetics: [], meanings: [] };
const legacy = [{ word: 'synthetic', count: 0.5, createdAt: 1, updatedAt: 2,
  history: [{ timestamp: 2, context: '<script>literal</script>', url: 'https://example.test/private', definition }] }];
beforeEach(() => local.values.clear());
function fixture(options?: { sourcePrivacyCap?: boolean; initialSyncContext?: boolean; initialSyncURLs?: boolean }) {
  const admissions: string[] = [];
  const states = new Map<string, WireEntry>(), events = new Map<string, Record<string, unknown>[]>(), receipts = new Map<string, unknown>();
  const calls: string[] = [];
  const preferencesCalls: Array<{ timezone: string; syncContext: boolean; syncURLs: boolean }> = [];
  const clearCalls: Array<{ requestId: string; sourceRevision: number }> = [];
  let drop = false, dropHistory = false, dropClear = false, expose = false, noOpHistory = false, epoch = 'synthetic-epoch';
  let serverSyncContext = options?.initialSyncContext ?? false;
  let serverSyncURLs = options?.initialSyncURLs ?? false;
  let sourceRevision = 0;
  const clearReceipts = new Map<string, number>();
  const capabilities = [
    'history-order-v1', 'history-version-v1', 'explicit-lifecycles-v1', 'translation-source-v2',
    ...(options?.sourcePrivacyCap ? ['source-privacy-v1'] : []),
  ];
  const connection: Connection = { origin: 'https://api.example.test', credentials: { userId: 'synthetic-user', deviceId: 'synthetic-device', accessToken: '', refreshToken: '', accessExpiresAtMs: 0, refreshExpiresAtMs: 0 } };
  const checkSourcePrivacy = (revision: number | undefined, context: unknown, url: unknown) => {
    if (((typeof context === 'string' && context) || (typeof url === 'string' && url)) && (revision ?? 0) !== sourceRevision) {
      throw new BackendError(409, 'SOURCE_REVISION_CHANGED', false);
    }
    if (typeof context === 'string' && context && !serverSyncContext) throw new BackendError(400, 'CONTEXT_SYNC_NOT_ENABLED', false);
    if (typeof url === 'string' && url && !serverSyncURLs) throw new BackendError(400, 'URL_SYNC_NOT_ENABLED', false);
  };
  const client = {
    current: async () => connection,
    request: async (path: string, method?: string, body?: unknown, _epoch?: string, frozen?: string) => {
      if (path === '/api/v1/me') return { userId: connection.credentials.userId, deviceId: connection.credentials.deviceId, epoch,
        timezone: 'Asia/Shanghai', reviewDay: reviewDay(Date.now(), 'Asia/Shanghai'), reviewAdmissionIds: admissions.slice(),
        displayName: 'synthetic-github', sourceRevision, syncContext: serverSyncContext, syncURLs: serverSyncURLs, syncCapabilities: capabilities };
      if (path === '/api/v1/preferences' && method === 'PUT') {
        const input = body as { timezone: string; syncContext: boolean; syncURLs: boolean };
        preferencesCalls.push(structuredClone(input));
        serverSyncContext = input.syncContext;
        serverSyncURLs = input.syncURLs;
        return { updated: true };
      }
      if (path === '/api/v1/sources/clear' && method === 'POST') {
        const input = body as { requestId: string; sourceRevision: number };
        clearCalls.push(structuredClone(input));
        if (dropClear) { dropClear = false; throw new TypeError('Synthetic clear response lost'); }
        const prior = clearReceipts.get(input.requestId);
        if (prior !== undefined) {
          if (prior !== input.sourceRevision + 1) throw new BackendError(409, 'OPERATION_ID_REUSED', false);
          return { cleared: true, sourceRevision: prior };
        }
        if (input.sourceRevision !== sourceRevision) throw new BackendError(409, 'SOURCE_REVISION_CHANGED', false);
        sourceRevision++;
        serverSyncContext = false;
        serverSyncURLs = false;
        for (const list of events.values()) {
          for (const ev of list) { ev.context = ''; ev.url = ''; }
        }
        clearReceipts.set(input.requestId, sourceRevision);
        return { cleared: true, sourceRevision };
      }
      if (path.includes('/sync/snapshot') || path.includes('/sync/changes')) {
        const boundary = expose ? [...states.values()].reduce((sum, entry) => sum + entry.version, 0) : 0;
        const after = Number(new URL('https://example.test' + path).searchParams.get('after'));
        return { epoch, boundary, nextCursor: boundary, hasMore: false,
          changes: expose ? [...states.values()].map((entry, index) => ({ entry: structuredClone(entry), sequence: boundary - states.size + index + 1 }))
            .filter(change => change.sequence > after) : [] };
      }
      if (path.includes('/history')) {
        const url = new URL('https://example.test' + path), id = decodeURIComponent(url.pathname.split('/')[4]);
        const all = (events.get(id) ?? []).map(ev => ({
          id: ev.id, timestamp: ev.timestamp, definition: ev.definition, position: ev.position,
          ...(serverSyncContext && typeof ev.context === 'string' ? { context: ev.context } : {}),
          ...(serverSyncURLs && typeof ev.url === 'string' ? { url: ev.url } : {}),
        }));
        const after = Number(url.searchParams.get('after')) || 0;
        return { entryVersion: states.get(id)?.version ?? 1, events: all.slice(after, after + 25),
          hasMore: after + 25 < all.length, nextCursor: String(Math.min(after + 25, all.length)) };
      }
      if (path === '/api/v1/sync/operations') {
        calls.push(frozen!);
        if (new TextEncoder().encode(frozen).byteLength > MAX_BODY_BYTES) throw new BackendError(413, 'REQUEST_TOO_LARGE');
        const op = parseOperation(JSON.parse(frozen!));
        if (receipts.has(op.operationId)) return receipts.get(op.operationId);
        let entry = states.get(op.entryId);
        if (entry && ['reset', 'delete', 'legacyMerge', 'review'].includes(op.kind) && op.baseVersion !== entry.version) throw new BackendError(409, 'VERSION_CONFLICT');
        if (!entry) {
          entry = { id: op.entryId, word: String(op.payload.word), normalizedKey: String(op.payload.word), kind: 'word',
            count: op.payload.count as number, definition: op.payload.definition, notes: '', createdAtMs: 1, updatedAtMs: 2,
            version: 1, deleted: false, review: null, reviewVersion: 0, historyOrdering: 'retained' };
          states.set(op.entryId, entry);
        } else {
          if (op.kind === 'review') {
            const event = op.payload.event as { id: string; baseReviewVersion: number; answeredAtMs: number; result: string };
            if (entry.reviewVersion !== event.baseReviewVersion) throw new BackendError(409, 'REVIEW_VERSION_CONFLICT');
            if (!entry.review) admissions.push(event.id);
            entry.review = nextReview(entry.review, event.result, event.answeredAtMs);
            entry.reviewVersion++;
          }
          if (op.kind === 'record') {
            const ev = op.payload.event as Record<string, unknown>;
            checkSourcePrivacy(op.sourceRevision, ev.context, ev.url);
            entry.count = (entry.count ?? 0) + 1;
            const previous = events.get(entry.id) ?? [];
            events.set(entry.id, [...previous, { ...ev, context: ev.context ?? '', url: ev.url ?? '', position: previous.length + 1 }]);
          }
          if (op.kind === 'importHistory' && !noOpHistory) {
            const list = op.payload.events as Record<string, unknown>[];
            for (const ev of list) checkSourcePrivacy(op.sourceRevision, ev.context, ev.url);
            const previous = events.get(entry.id) ?? [];
            events.set(entry.id, [...previous, ...list.map((event, index) => ({ ...event, context: event.context ?? '', url: event.url ?? '', position: previous.length + index + 1 }))]);
          }
          if (op.kind === 'enrichSource') {
            const list = op.payload.events as Record<string, unknown>[];
            const existing = events.get(entry.id) ?? [];
            for (const patch of list) {
              checkSourcePrivacy(op.sourceRevision, patch.context, patch.url);
              const prior = existing.find(row => row.id === patch.id);
              if (!prior) throw new BackendError(404, 'EVENT_NOT_FOUND', false);
              if (patch.context !== undefined) prior.context = patch.context;
              if (patch.url !== undefined) prior.url = patch.url;
            }
          }
          if (!(op.kind === 'importHistory' && noOpHistory)) entry.version++;
          if (op.kind === 'legacyMerge') entry.count = (entry.count ?? 0) + Number(op.payload.countDelta);
          if (op.kind === 'reset') entry.count = 0;
          if (op.kind === 'delete') entry.deleted = true;
        }
        const result = structuredClone({ status: 'applied', operationId: op.operationId, cursor: 0, entry });
        receipts.set(op.operationId, result);
        if (drop) { drop = false; throw new TypeError('Synthetic committed response lost'); }
        if (dropHistory && op.kind === 'importHistory') { dropHistory = false; throw new TypeError('Synthetic committed history response lost'); }
        return result;
      }
      throw new Error('Unexpected fixture request: ' + path);
    },
  } as unknown as BackendClient;
  return { client, calls, preferencesCalls, clearCalls, states, events, admissions, connection,
    drop: () => { drop = true; }, dropHistory: () => { dropHistory = true; }, dropClear: () => { dropClear = true; },
    expose: () => { expose = true; }, noOpHistory: () => { noOpHistory = true; },
    setServerPrivacy: (context: boolean, urls: boolean, bumpRevision = false) => {
      serverSyncContext = context; serverSyncURLs = urls; if (bumpRevision) sourceRevision++;
    },
    restore: () => { epoch = 'restored-epoch'; states.clear(); events.clear(); receipts.clear(); } };
}
function grade(view: ReviewView): ReviewMessage {
  const { entryId, version } = view.card!;
  return { type: 'REVIEW_ANSWER', entryId, version, scope: view.scope, result: 'remembered' };
}
const loadReview = { type: 'REVIEW_GET' } as const;

it('keeps a local learning sentence through restart, count reset and reordering while preserving original history and keeping it out of the account', async () => {
  const f = fixture(), db = new VocabularyDB(crypto.randomUUID());
  const store = new CloudVocabulary(db, f.client);
  await store.saveWord('synthetic', definition, 'Original synthetic text.', 'https://a.test', 10);
  const [entry] = await store.getAllWords(true);
  const sentence = 'Edited synthetic text.';
  const edit = { type: 'STUDY_EDIT', entryId: entry.id!, scope: entry.study!.scope,
    edit: { kind: 'sentence', event: entry.study!.events[0], sentence, previous: null } } as const;
  await store.changeStudy(edit);
  const exported = JSON.parse(await store.exportData());
  expect(exported[0].history[0].context).toBe('Original synthetic text.');
  expect(exported[0].study).toEqual({ sentences: { '0': sentence } });
  expect(JSON.stringify(await store.getWord('synthetic'))).not.toContain(sentence);
  const reopened = new CloudVocabulary(db, f.client);
  await reopened.resetCount('synthetic');
  await reopened.importData(JSON.stringify(legacy));
  const [updated] = await reopened.getAllWords(true);
  expect(updated.study?.events[1]).toBe(edit.edit.event);
  expect(updated.study?.sentences?.[edit.edit.event]).toBe(sentence);
  expect((await reopened.review(loadReview)).card?.examples[0].sentence).toBe(sentence);
  await reopened.activateAccount();
  await expect(reopened.changeStudy(edit)).rejects.toThrow('changing vocabulary');
  expect(JSON.stringify(await reopened.getAllWords(true))).not.toContain(sentence);
  expect(f.calls.join('')).not.toContain(sentence);
});

it('keeps account example edits out of sync operations and review events while preserving them in local JSON backup', async () => {
  const f = fixture(), store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), f.client);
  await store.activateAccount();
  await store.saveWord('synthetic', definition, 'Original synthetic text.', 'https://a.test', 10);
  await store.synchronize();
  const [entry] = await store.getAllWords(true);
  const sentence = 'My private synthetic example.';
  const before = f.calls.length;
  await store.changeStudy({ type: 'STUDY_EDIT', entryId: entry.id!, scope: entry.study!.scope,
    edit: { kind: 'sentence', event: entry.study!.events[0], sentence, previous: null } });
  expect((await store.status()).pending).toBe(0);
  const view = await store.review(loadReview);
  expect(view.card?.examples[0].sentence).toBe(sentence);
  await store.review(grade(view));
  expect(f.calls.length).toBe(before + 1);
  expect(f.calls.join('')).not.toContain(sentence);
  const backup = JSON.parse(await store.exportData());
  expect(backup[0].history[0].context).toBe('Original synthetic text.');
  expect(backup[0].study).toEqual({ sentences: { '0': sentence } });
});

it('orders due cards before new cards and grades atomically across restarts without changing backups', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const db = new VocabularyDB(crypto.randomUUID()), { client } = fixture();
    const store = new CloudVocabulary(db, client);
    await store.saveWord('charge', definition, 'They charge a fee.', 'https://fee.test', 1);
    await store.saveWord('charge', definition, 'Please charge the battery.', 'https://example.test', 2);
    await store.saveWord('later', definition, '', '', 2);
    const before = await store.exportData();
    const first = await store.review(loadReview);
    expect(first.card?.examples[0].masked).toBe('Please ____ the battery.');
    const answer = grade(first);
    const results = await Promise.allSettled([store.review(answer), store.review(answer)]);
    expect(results.map(r => r.status)).toEqual(['fulfilled', 'rejected']);
    expect(await store.exportData()).toBe(before);
    const second = new CloudVocabulary(db, client);
    const next = await second.review(loadReview);
    expect(next.card?.word).toBe('later');
    expect(next.nextDueAt).toBe(Date.now() + 86_400_000);
    clock.mockReturnValue(next.nextDueAt!);
    await second.resetCount('charge');
    const due = await second.review(loadReview);
    expect(due).toMatchObject({ dueCount: 1, newCount: 1, card: { word: 'charge', version: 1, isNew: false } });
    expect(due.card?.examples).toHaveLength(2);
    expect(due.card?.examples[0].masked).toBe('They ____ a fee.');
    await expect(second.review(answer)).rejects.toThrow('queue changed');
    expect((await second.review(grade(due))).nextDueAt).toBe(Date.now() + 3 * 86_400_000);
  } finally { clock.mockRestore(); }
});

it('reopens the next example without changing admission, schedule, preferred example or backup', async () => {
  const store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), fixture().client);
  await store.saveWord('charge', definition, 'They charge a fee.', 'https://fee.test', 1);
  await store.saveWord('charge', definition, 'Please charge the battery.', 'https://power.test', 2);
  const [entry] = await store.getAllWords(true);
  await store.changeStudy({ type: 'STUDY_EDIT', scope: entry.study!.scope, entryId: entry.id!,
    edit: { kind: 'pin', event: entry.study!.events[0], enabled: true } });
  const first = await store.review(loadReview);
  expect(first.card?.examples[0].sentence).toBe('They charge a fee.');
  const retry = { type: 'REVIEW_RETRY', scope: first.scope, entryId: entry.id!, version: 1 } as const;
  expect((await store.review(retry)).retryCard).toBeUndefined();
  const before = await store.exportData();
  const after = await store.review({ ...retry, type: 'REVIEW_ANSWER', result: 'forgot', version: 0 });
  const second = await store.review(retry);
  expect(second.retryCard?.examples[0].sentence).toBe('Please charge the battery.');
  expect(second.retryCard?.examples[1].sentence).toBe('They charge a fee.');
  expect(await store.review(retry)).toEqual(second);
  expect(await store.review(loadReview)).toEqual(after);
  expect(await store.exportData()).toEqual(before);
  expect((await store.getAllWords(true))[0].study?.pinned).toBe(entry.study!.events[0]);
  for (const patch of [{ scope: 'other' }, { version: 2 }, { entryId: 'gone' }]) {
    expect((await store.review({ ...retry, ...patch })).retryCard).toBeUndefined();
  }
  const clock = vi.spyOn(Date, 'now').mockReturnValue(after.nextDueAt!);
  try {
    const due = await store.review(retry);
    expect(due.retryCard).toBeUndefined();
    expect(due.card?.examples[0].sentence).toBe('They charge a fee.');
  } finally { clock.mockRestore(); }
  await store.deleteWord('charge');
  expect((await store.review(retry)).retryCard).toBeUndefined();
});

it('reads only synced retry cards and sends no extra operation or admission', async () => {
  const f = fixture(), store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), f.client);
  await store.activateAccount();
  await store.saveWord('synthetic', definition, 'A synthetic example.', '');
  await store.synchronize();
  const first = await store.review(loadReview);
  const retry = { type: 'REVIEW_RETRY', scope: first.scope, entryId: first.card!.entryId, version: 1 } as const;
  await store.review({ ...retry, type: 'REVIEW_ANSWER', version: 0, result: 'fuzzy' });
  const count = f.calls.length;
  expect((await store.review(retry)).retryCard?.word).toBe('synthetic');
  expect(f.calls).toHaveLength(count);
  expect(f.admissions).toHaveLength(1);
  expect(f.states.get(retry.entryId)?.reviewVersion).toBe(1);
  await store.setEnabled(false);
  expect((await store.review(retry)).retryCard).toBeUndefined();
});

it('limits new cards to twenty per day even if an admitted word is deleted', async () => {
  const store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), fixture().client);
  await store.importData(JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ ...legacy[0], word: 'item' + String.fromCharCode(97 + i) }))));
  let view = await store.review(loadReview);
  const firstId = view.card!.entryId;
  for (let n = 20; n; n--) {
    expect(view.newCount).toBe(n);
    view = await store.review(grade(view));
    if (n === 20) {
      const retry = await store.review({ type: 'REVIEW_RETRY', scope: view.scope, entryId: firstId, version: 1 });
      expect(retry.newCount).toBe(19);
      expect(retry.retryCard?.entryId).toBe(firstId);
    }
  }
  await store.deleteWord(firstId);
  expect((await store.review(loadReview)).card).toBeUndefined();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 86_400_000);
  try {
    expect(await store.review(loadReview)).toMatchObject({ dueCount: 19, newCount: 1, card: { isNew: false } });
  } finally { clock.mockRestore(); }
});

it('uses server admissions, owner scope and a frozen grade after a lost acknowledgment', async () => {
  const f = fixture(), store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), f.client);
  await store.importData(JSON.stringify(legacy));
  const local = await store.review(loadReview);
  f.admissions.push(...Array.from({ length: 19 }, (_, i) => 'seen-' + i));
  await store.activateAccount();
  await store.saveWord('alpha', definition, 'An alpha example.', 'https://example.test', 1);
  await store.saveWord('beta', definition, '', '', 2);
  await store.synchronize();
  await expect(store.review(grade(local))).rejects.toThrow('queue changed');
  const view = await store.review(loadReview);
  expect(view.newCount).toBe(1);
  f.drop();
  await expect(store.review(grade(view))).rejects.toThrow('lost');
  const frozen = f.calls.at(-1)!;
  expect(frozen).not.toContain('example.test');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
  try {
    await store.synchronize();
    expect(f.calls.at(-1)).toBe(frozen);
    expect(f.admissions).toHaveLength(20);
    expect(f.states.get(view.card!.entryId)?.reviewVersion).toBe(1);
    expect((await store.review(loadReview)).newCount).toBe(0);
    expect((await store.status()).pending).toBe(0);
  } finally { clock.mockRestore(); }
});

it('refreshes a grade already submitted on another device and allows further sync', async () => {
  const f = fixture(), store = new CloudVocabulary(new VocabularyDB(crypto.randomUUID()), f.client);
  await store.activateAccount();
  await store.saveWord('synthetic', definition, '', '');
  await store.synchronize();
  const view = await store.review(loadReview);
  const remote = f.states.get(view.card!.entryId)!;
  remote.review = nextReview(null, 'forgot', Date.now());
  remote.version++;
  remote.reviewVersion++;
  f.expose();
  await expect(store.review(grade(view))).rejects.toThrow('Review changed');
  expect(await store.status()).toMatchObject({ enabled: true, conflicts: 0, pending: 0 });
  expect((await store.review(loadReview)).nextDueAt).toBe(remote.review.dueAtMs);
  await store.resetCount('synthetic');
  await store.synchronize();
  expect(remote.count).toBe(0);
  expect(remote.reviewVersion).toBe(1);
});
it('retries initialization on the same repository after a transient read failure', async () => {
  local.values.set('local:words', legacy);
  const database = new VocabularyDB('fixture-' + crypto.randomUUID());
  const failure = new Error('Temporary vocabulary read failure');
  vi.spyOn(database, 'read').mockRejectedValueOnce(failure);
  const repository = new CloudVocabulary(database, fixture().client);

  await expect(repository.exportData()).rejects.toBe(failure);
  expect(JSON.parse(await repository.exportData())).toEqual(legacy);
});

it('can reopen the vocabulary after a blocked upgrade', async () => {
  local.values.set('local:words', legacy);
  const repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), fixture().client);
  const open = indexedDB.open.bind(indexedDB);
  const spy = vi.spyOn(indexedDB, 'open').mockImplementationOnce((name, version) => {
    const request = open(name, version);
    queueMicrotask(() => request.onblocked?.(new IDBVersionChangeEvent('blocked')));
    return request;
  });
  try {
    await expect(repository.exportData()).rejects.toThrow('Close older extension pages');
    expect(JSON.parse(await repository.exportData())).toEqual(legacy);
  } finally { spy.mockRestore(); }
});

it('retains the original local store and preserves legacy JSON, literal source data and reset semantics across restart', async () => {
  local.values.set('local:words', legacy);
  const name = 'fixture-' + crypto.randomUUID(), first = new CloudVocabulary(new VocabularyDB(name), fixture().client);
  expect(JSON.parse(await first.exportData())).toEqual(legacy);
  await first.resetCount('synthetic');
  const second = new CloudVocabulary(new VocabularyDB(name), fixture().client);
  expect((await second.getWord('synthetic'))?.count).toBe(0);
  expect((await second.getWord('synthetic'))?.history).toEqual(legacy[0].history);
  expect(local.values.get('local:words')).toEqual(legacy);
  await second.importData(JSON.stringify(legacy));
  expect((await second.getWord('synthetic'))?.count).toBe(0.5);
  expect((await second.getWord('synthetic'))?.history).toHaveLength(2);
});
it('freezes one request, retries it after reopening without another count increment and excludes source fields', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    local.values.set('local:words', legacy);
    const name = 'fixture-' + crypto.randomUUID(), api = fixture();
    let repository = new CloudVocabulary(new VocabularyDB(name), api.client);
    await repository.openAccount(true);
    expect(api.calls).toHaveLength(0);
    api.drop();
    await expect(repository.setEnabled(true)).rejects.toThrow(/response lost/);
    const frozen = api.calls[0];
    repository = new CloudVocabulary(new VocabularyDB(name), api.client);
    expect((await repository.status()).pending).toBe(2);
    vi.setSystemTime(Date.now() + 31_000);
    await repository.synchronize();
    expect(api.calls[1]).toBe(frozen);
    expect([...api.states.values()][0].count).toBe(0.5);
    await repository.saveWord('synthetic', definition, 'private context', 'https://example.test/private', 3);
    await repository.synchronize();
    expect([...api.states.values()][0].count).toBe(1.5);
    const record = JSON.parse(api.calls.at(-1)!);
    expect(record.payload.event).not.toHaveProperty('context'); expect(record.payload.event).not.toHaveProperty('url');
    await repository.resetCount('synthetic'); await repository.synchronize();
    expect([...api.states.values()][0].count).toBe(0);
    expect((await repository.getWord('synthetic'))?.history).toHaveLength(2);
    expect((await repository.status()).pending).toBe(0);
    await repository.useLocal();
    expect(JSON.parse(await repository.exportData())).toEqual(legacy);
  } finally { vi.useRealTimers(); }
});
it('rejects an invalid import before publishing any vocabulary change', async () => {
  local.values.set('local:words', legacy);
  const repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), fixture().client);
  await expect(repository.importData(JSON.stringify([...legacy, { word: 'bad', count: -1 }]))).rejects.toThrow();
  expect(JSON.parse(await repository.exportData())).toEqual(legacy);
});
it('opens retained local vocabulary when account selection is disabled without erasing the old account', async () => {
  local.values.set('local:words', legacy);
  const name = 'fixture-' + crypto.randomUUID(), api = fixture();
  const previous = new CloudVocabulary(new VocabularyDB(name), api.client);
  await previous.openAccount(true);
  await previous.saveWord('cloudonly', { ...definition, word: 'cloudonly' }, 'private fixture', 'https://example.test/account', 3);
  const released = new CloudVocabulary(new VocabularyDB(name), api.client, false);
  expect(JSON.parse(await released.exportData())).toEqual(legacy);
  expect(await released.getWord('cloudonly')).toBeNull();
  expect(api.calls).toHaveLength(0);
  const restored = new CloudVocabulary(new VocabularyDB(name), api.client);
  expect(await restored.getWord('cloudonly')).not.toBeNull();
  expect(local.values.get('local:words')).toEqual(legacy);
});

it('retains the offline reset version through pull instead of overwriting another device count', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount(true); await repository.setEnabled(true);
  const cloud = [...api.states.values()][0], observed = cloud.version;
  await repository.resetCount('synthetic');
  cloud.version++; cloud.count = 7; api.expose();
  await expect(repository.synchronize()).rejects.toThrow('VERSION_CONFLICT');
  expect(JSON.parse(api.calls.at(-1)!).baseVersion).toBe(observed);
  expect(cloud.count).toBe(7);
  expect((await repository.getWord('synthetic'))?.count).toBe(0);
  expect(await repository.status()).toMatchObject({ enabled: false, conflicts: 1 });
});

it('does not rebase a dependent reset over unseen changes acknowledged by an additive record', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount(true); await repository.setEnabled(true);
  const cloud = [...api.states.values()][0], observed = cloud.version;
  await repository.saveWord('synthetic', definition, 'private', '', 3);
  await repository.resetCount('synthetic');
  cloud.version += 2; cloud.count = 7; api.expose();
  await expect(repository.synchronize()).rejects.toThrow('VERSION_CONFLICT');
  expect(JSON.parse(api.calls.at(-1)!).baseVersion).toBe(observed + 1);
  expect(cloud.count).toBe(8);
  expect((await repository.getWord('synthetic'))?.count).toBe(0);
});

it('archives the old epoch and exact queue before cloud recovery and retains exportable local sources', async () => {
  local.values.set('local:words', legacy);
  const name = 'fixture-' + crypto.randomUUID(), api = fixture();
  let repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  await repository.openAccount(true);
  const original = await repository.exportData();
  api.restore();
  await expect(repository.setEnabled(true)).rejects.toThrow('server was restored');
  expect(await repository.status()).toMatchObject({ enabled: false, pending: 2, failure: 'SYNC_EPOCH_CHANGED' });
  await repository.archiveAndReloadCloud();
  const status = await repository.status();
  expect(status).toMatchObject({ enabled: false, pending: 0 });
  expect(status.archives).toHaveLength(1);
  expect(await repository.getAllWords()).toEqual([]);
  repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  expect(await repository.exportArchive(status.archives[0].key)).toBe(original);
  expect(api.calls).toHaveLength(0);
  await repository.useLocal();
  expect(JSON.parse(await repository.exportData())).toEqual(legacy);
  await expect(repository.exportArchive(status.archives[0].key)).rejects.toThrow('different account');
});

it('stages paginated history across reopening and restores retained position independently of ID order', async () => {
  const api = fixture(), name = 'fixture-' + crypto.randomUUID();
  const remote: WireEntry = { id: 'remote', word: 'synthetic', normalizedKey: 'synthetic', kind: 'word',
    count: 0.5, definition, notes: '', createdAtMs: 1, updatedAtMs: 2, version: 1, deleted: false,
    review: null, reviewVersion: 0, historyOrdering: 'retained' };
  api.states.set(remote.id, remote); api.expose();
  const history = Array.from({ length: 275 }, (_, index) => ({ id: String(index).padStart(4, '0'),
    timestamp: 275 - index, definition, position: 275 - index }));
  api.events.set(remote.id, history);
  let repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  await repository.openAccount();
  expect((await repository.getWord('synthetic'))?.history).toHaveLength(0);
  repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  await repository.openAccount();
  const word = await repository.getWord('synthetic');
  expect(word?.history).toHaveLength(275); expect(word?.count).toBe(0.5);
  expect(word?.history.map(record => record.timestamp)).toEqual(Array.from({ length: 275 }, (_, index) => index + 1));
});

it('keeps two account partitions and anonymous vocabulary isolated without automatic upload', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount();
  await repository.saveWord('first', { ...definition, word: 'first' }, '', '', 3);
  api.connection.credentials.userId = 'another-user';
  await repository.openAccount();
  expect(await repository.getAllWords()).toEqual([]);
  await repository.saveWord('second', { ...definition, word: 'second' }, '', '', 4);
  api.connection.credentials.userId = 'synthetic-user';
  await repository.openAccount();
  expect((await repository.getAllWords()).map(entry => entry.word)).toEqual(['first']);
  expect(api.calls).toHaveLength(0);
  await repository.useLocal(); expect(JSON.parse(await repository.exportData())).toEqual(legacy);
});

it('preserves new import history order and unknown legacy fields without trusting presentation metadata', async () => {
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  const imported = [{ ...legacy[0], id: 'legacy-extra-id', currentDefinition: 'untrusted extra field', countKnown: false,
    history: [{ ...legacy[0].history[0], timestamp: 10 }, { ...legacy[0].history[0], timestamp: 1 }] }];
  await repository.importData(JSON.stringify(imported));
  expect(JSON.parse(await repository.exportData())).toEqual(imported);
  const entry = (await repository.getAllWords())[0];
  expect(entry.id).not.toBe('legacy-extra-id'); expect(entry.currentDefinition).toBeUndefined(); expect(entry.countKnown).toBe(true);
  await repository.resetCount(entry.id!);
  expect((await repository.getWord(entry.id!))?.history.map(event => event.timestamp)).toEqual([10, 1]);
});

it('records against the existing normalized cloud spelling instead of creating a duplicate', async () => {
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  api.states.set('remote', { id: 'remote', word: 'Synthetic', normalizedKey: 'synthetic', kind: 'proper_noun',
    count: 0.5, definition, notes: '', createdAtMs: 1, updatedAtMs: 2, version: 1, deleted: false,
    review: null, reviewVersion: 0, historyOrdering: 'retained' });
  api.expose(); await repository.openAccount();
  await repository.saveWord('synthetic', definition, '', '', 3);
  await repository.setEnabled(true);
  expect(JSON.parse(api.calls.at(-1)!)).toMatchObject({ entryId: 'remote', kind: 'record' });
  expect(api.states.size).toBe(1);
});

it('propagates a no-op version adjustment through the whole causal queue before freezing later requests', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount(true);
  await repository.resetCount('synthetic'); await repository.deleteWord('synthetic');
  api.noOpHistory();
  await repository.setEnabled(true);
  const reset = api.calls.map(body => JSON.parse(body)).find(op => op.kind === 'reset');
  const deletion = api.calls.map(body => JSON.parse(body)).find(op => op.kind === 'delete');
  expect(reset.baseVersion).toBe(1); expect(deletion.baseVersion).toBe(2);
  expect(await repository.status()).toMatchObject({ pending: 0, conflicts: 0 });
});

it.each(['local', 'round-trip', 'another-account'])('rejects a context-menu save after a %s vocabulary switch, including returning to the original account', async change => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount();
  let release!: (value: typeof definition) => void, started!: () => void;
  const lookup = new Promise<typeof definition>(resolve => { release = resolve; });
  const ready = new Promise<void>(resolve => { started = resolve; });
  const sendMessage = vi.fn(async (_tab: number, message: { type: string }) => message.type === 'EXTRACT_CONTEXT' ? { context: 'Synthetic context' } : undefined);
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const save = handleContextMenuClick({ storageService: repository,
      dictionaryService: { getDefinition: () => { started(); return lookup; } }, tabs: { sendMessage },
      status: { clear: async () => {}, show: async () => {} },
    }, { menuItemId: 'remember-me', selectionText: 'synthetic', pageUrl: 'https://example.test/fixture' }, { id: 1 });
    await ready;
    if (change === 'another-account') {
      api.connection.credentials.userId = 'another-user'; await repository.openAccount();
    } else {
      await repository.useLocal();
      if (change === 'round-trip') await repository.openAccount();
    }
    release(definition); await save;
    expect(sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ notificationType: 'error', message: expect.stringContaining('vocabulary changed') }), { frameId: 0 });
    expect((await repository.status()).pending).toBe(0);
    if (change !== 'local') expect(await repository.getAllWords()).toEqual([]);
    api.connection.credentials.userId = 'synthetic-user'; await repository.openAccount();
    expect(await repository.getAllWords()).toEqual([]);
    await repository.useLocal(); expect(JSON.parse(await repository.exportData())).toEqual(legacy);
    expect(api.calls).toHaveLength(0);
  } finally { consoleError.mockRestore(); }
});

const largeLegacy = () => [{ ...legacy[0], history: Array.from({ length: 25 }, (_, index) => ({
  ...legacy[0].history[0], timestamp: index + 1,
  definition: { ...definition, meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: '释'.repeat(12_000) }] }] },
})) }];

it('keeps a captured writer usable while only sync is paused', async () => {
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount();
  const writer = await repository.captureWriter();
  await repository.pause();
  await writer.saveWord('synthetic', definition, 'Private context', 'https://example.test/private', 3);
  expect((await repository.getWord('synthetic'))?.count).toBe(1);
  expect((await repository.getWord('synthetic'))?.history).toHaveLength(1);
  expect(await repository.status()).toMatchObject({ enabled: false, pending: 2 });
  expect(api.calls).toHaveLength(0);
});

it('rejects a captured writer after cloud recovery replaces the same account partition', async () => {
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount();
  const writer = await repository.captureWriter();
  await repository.archiveAndReloadCloud();
  await expect(writer.saveWord('synthetic', definition, '', '', 3)).rejects.toThrow('vocabulary changed');
  expect(await repository.getAllWords()).toEqual([]);
  expect(await repository.status()).toMatchObject({ enabled: false, pending: 0 });
});

it.each(['copy', 'import'])('uploads %s history by UTF-8 byte limits and retains every event without blocking later changes', async mode => {
  const imported = largeLegacy(), api = fixture();
  if (mode === 'copy') local.values.set('local:words', imported);
  const repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount(mode === 'copy');
  if (mode === 'import') await repository.importData(JSON.stringify(imported));
  await repository.setEnabled(true);
  const history = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'importHistory');
  expect(history.length).toBeGreaterThan(1);
  expect(history.every(op => op.payload.events.length <= MAX_EVENTS)).toBe(true);
  expect(history.flatMap(op => op.payload.events).map(event => event.timestamp)).toEqual(imported[0].history.map(event => event.timestamp));
  expect(api.calls.every(body => new TextEncoder().encode(body).byteLength <= MAX_BODY_BYTES)).toBe(true);
  expect([...api.events.values()][0]).toHaveLength(25);
  await repository.saveWord('another', { ...definition, word: 'another' }, '', '', 30);
  await repository.synchronize();
  expect(api.states.size).toBe(2);
  expect(await repository.status()).toMatchObject({ enabled: true, pending: 0, conflicts: 0 });
});

it('retries an acknowledged large history chunk unchanged after restart and keeps a later reset causal', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    local.values.set('local:words', largeLegacy());
    const api = fixture(), database = new VocabularyDB('fixture-' + crypto.randomUUID());
    let repository = new CloudVocabulary(database, api.client);
    await repository.openAccount(true); await repository.resetCount('synthetic');
    api.dropHistory(); await expect(repository.setEnabled(true)).rejects.toThrow('history response lost');
    const frozen = api.calls.at(-1);
    repository = new CloudVocabulary(database, api.client);
    vi.setSystemTime(Date.now() + 31_000); await repository.synchronize();
    expect(api.calls[2]).toBe(frozen);
    expect([...api.events.values()][0]).toHaveLength(25);
    expect([...api.states.values()][0].count).toBe(0);
    expect((await repository.getWord('synthetic'))?.history).toHaveLength(25);
    expect(await repository.status()).toMatchObject({ pending: 0, conflicts: 0 });
  } finally { vi.useRealTimers(); }
});

it.each(['copy', 'import'])('rejects a single oversize history during account %s atomically while retaining its local backup', async mode => {
  const tooLarge = [{ ...legacy[0], history: [{ ...legacy[0].history[0], definition: {
    ...definition, meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'x'.repeat(MAX_BODY_BYTES) }] }],
  } }, legacy[0].history[0]] }];
  local.values.set('local:words', tooLarge);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('fixture-' + crypto.randomUUID()), api.client);
  await repository.openAccount();
  if (mode === 'copy') await expect(repository.openAccount(true)).rejects.toThrow(/too large to sync/);
  else await expect(repository.importData(JSON.stringify([{ ...legacy[0], word: 'small' }, ...tooLarge]))).rejects.toThrow(/too large to sync/);
  expect(await repository.getAllWords()).toEqual([]);
  expect(await repository.status()).toMatchObject({ pending: 0, conflicts: 0 });
  expect(api.calls).toHaveLength(0);
  await repository.useLocal(); expect(JSON.parse(await repository.exportData())).toEqual(tooLarge);
});

it('previews the verified GitHub target, skips duplicates and copies only new words without uploading', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('migration-' + crypto.randomUUID()), api.client);
  await repository.openAccount(true); await repository.setEnabled(true); api.expose();
  await repository.useLocal(); await repository.saveWord('new-word', definition, 'private', 'https://example.test/private', 4);
  const original = await repository.exportData(), sent = api.calls.length;
  const preview = await repository.previewLocalMigration();
  expect(preview).toMatchObject({ displayName: 'synthetic-github', total: 2, copy: 1, skip: 1 });
  expect(preview.items.map(item => [item.word, item.action])).toEqual([['synthetic', 'skip'], ['new-word', 'copy']]);
  expect((await repository.status()).displayName).toBe('synthetic-github');
  expect((await repository.status()).enabled).toBe(false);
  expect(api.calls).toHaveLength(sent);
  await repository.confirmLocalMigration(preview.token);
  expect((await repository.status()).pending).toBe(2);
  expect(api.calls).toHaveLength(sent);
  expect((await repository.getWord('synthetic'))?.count).toBe(0.5);
  await expect(repository.confirmLocalMigration(preview.token)).rejects.toThrow();
  await repository.useLocal(); expect(await repository.exportData()).toBe(original);
});

it('rejects stale migration previews after vocabulary edits, account switches or restart', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), name = 'migration-' + crypto.randomUUID();
  const repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  const preview = await repository.previewLocalMigration();
  await repository.useLocal(); await repository.saveWord('later', definition, '', '', 4);
  await repository.openAccount();
  await expect(repository.confirmLocalMigration(preview.token)).rejects.toThrow('changed');
  expect((await repository.status()).pending).toBe(0);
  const latest = await repository.previewLocalMigration();
  const reopened = new CloudVocabulary(new VocabularyDB(name), api.client);
  await reopened.getAllWords();
  await expect(reopened.confirmLocalMigration(latest.token)).rejects.toThrow('changed');
  api.connection.credentials.userId = 'different-user';
  await expect(repository.confirmLocalMigration(latest.token)).rejects.toThrow('Account changed');
  expect(api.calls).toHaveLength(0);
});

it('signs in, selects account words and enables sync without copying anonymous words', async () => {
  local.values.set('local:words', legacy);
  const api = fixture();
  const remote: WireEntry = { id: 'remote-word', word: 'remote', normalizedKey: 'remote', kind: 'word', count: 2,
    definition, notes: '', createdAtMs: 1, updatedAtMs: 2, version: 1, deleted: false, review: null, reviewVersion: 0, historyOrdering: 'retained' };
  api.states.set(remote.id, remote); api.expose();
  api.client.signIn = vi.fn().mockResolvedValue(undefined);
  const name = 'sign-in-' + crypto.randomUUID();
  const repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  await repository.connect(api.connection.origin);
  expect(api.client.signIn).toHaveBeenCalledWith(api.connection.origin);
  expect((await repository.getAllWords()).map(word => word.word)).toEqual(['remote']);
  expect(await repository.status()).toMatchObject({ enabled: true, accountWords: 1, localWords: 1, downloading: false });
  expect(api.calls).toHaveLength(0);
  await repository.pause();
  expect((await repository.getAllWords()).map(word => word.word)).toEqual(['remote']);
  const restarted = new CloudVocabulary(new VocabularyDB(name), api.client);
  await restarted.restoreAccountView();
  expect((await restarted.status()).enabled).toBe(false);
  expect((await restarted.getAllWords()).map(word => word.word)).toEqual(['remote']);
  await restarted.useLocal(); expect(JSON.parse(await restarted.exportData())).toEqual(legacy);
});

it('finishes a previously connected local-only account while preserving the anonymous original', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('restore-' + crypto.randomUUID()), api.client);
  await repository.restoreAccountView();
  expect(await repository.status()).toMatchObject({ enabled: true, localWords: 1, accountWords: 0 });
  expect(await repository.getAllWords()).toEqual([]);
  expect(api.calls).toHaveLength(0);
});

it('keeps automatic sync on during migration preview and uploads only after confirmation', async () => {
  local.values.set('local:words', legacy);
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('merge-' + crypto.randomUUID()), api.client);
  await repository.activateAccount();
  const preview = await repository.previewLocalMigration();
  expect((await repository.status()).enabled).toBe(true);
  expect(api.calls).toHaveLength(0);
  await repository.confirmLocalMigration(preview.token);
  expect((await repository.status()).enabled).toBe(true);
  expect((await repository.status()).pending).toBe(0);
  expect(api.states.size).toBe(1);
  await expect(repository.confirmLocalMigration(preview.token)).rejects.toThrow('changed');
  await repository.useLocal(); expect(JSON.parse(await repository.exportData())).toEqual(legacy);
});

it('retains the selected account and retry intent when initial download fails', async () => {
  const api = fixture(), original = api.client.request.bind(api.client);
  let offline = true;
  api.client.request = async (...args: Parameters<BackendClient['request']>) => {
    if (offline) throw new TypeError('Synthetic offline');
    return original(...args);
  };
  const repository = new CloudVocabulary(new VocabularyDB('offline-' + crypto.randomUUID()), api.client);
  await expect(repository.activateAccount()).rejects.toThrow('offline');
  expect((await repository.status()).owner).not.toBe('anonymous');
  expect((await repository.status()).enabled).toBe(true);
  offline = false; await repository.restoreAccountView();
  expect((await repository.status()).downloading).toBe(false);
});

it('opens an account needing recovery without enabling or replaying its old queue', async () => {
  const api = fixture(), repository = new CloudVocabulary(new VocabularyDB('recovery-login-' + crypto.randomUUID()), api.client);
  await repository.activateAccount();
  api.restore();
  await expect(repository.synchronize()).rejects.toThrow('server was restored');
  await repository.useLocal();
  await expect(repository.restoreAccountView()).rejects.toThrow('Resolve account conflicts');
  expect(await repository.status()).toMatchObject({ enabled: false, failure: 'SYNC_EPOCH_CHANGED' });
  expect((await repository.status()).owner).not.toBe('anonymous');
  expect(api.calls).toHaveLength(0);
});

it('keeps context and URL out of record operations by default even when the server enabled them on another device', async () => {
  const api = fixture({ sourcePrivacyCap: true, initialSyncContext: true, initialSyncURLs: true });
  const repository = new CloudVocabulary(new VocabularyDB('privacy-default-' + crypto.randomUUID()), api.client);
  await repository.activateAccount();
  expect(await repository.status()).toMatchObject({ syncContext: false, syncURLs: false, sourceControlsAvailable: true });
  await repository.saveWord('synthetic', definition, 'Private sentence.', 'https://example.test/private', 10);
  await repository.synchronize();
  const recordOp = api.calls.map(body => JSON.parse(body)).find(op => op.kind === 'record');
  expect(recordOp).toBeDefined();
  expect(recordOp.sourceRevision).toBeUndefined();
  expect(recordOp.payload.event).not.toHaveProperty('context');
  expect(recordOp.payload.event).not.toHaveProperty('url');
  expect((await repository.getWord('synthetic'))?.history[0]).toMatchObject({
    context: 'Private sentence.',
    url: 'https://example.test/private',
  });
});

it('sends context only when syncContext=true and syncURLs=false, includes sanitized HTTP(S) URLs when syncURLs=true, and enforces syncURLs requires syncContext', async () => {
  const api = fixture({ sourcePrivacyCap: true });
  const name = 'privacy-optin-' + crypto.randomUUID();
  let repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  await repository.activateAccount();

  // Attempting to enable URLs without context keeps both off.
  await repository.setSourcePrivacy({ syncContext: false, syncURLs: true });
  expect(api.preferencesCalls.at(-1)).toMatchObject({ syncContext: false, syncURLs: false });
  expect(await repository.status()).toMatchObject({ syncContext: false, syncURLs: false });

  // Enable context only: sentence sent, URL stripped.
  await repository.setSourcePrivacy({ syncContext: true, syncURLs: false });
  expect(await repository.status()).toMatchObject({ syncContext: true, syncURLs: false });
  // Preference persists across reopening.
  repository = new CloudVocabulary(new VocabularyDB(name), api.client);
  expect(await repository.status()).toMatchObject({ syncContext: true, syncURLs: false });

  await repository.saveWord('alpha', { ...definition, word: 'alpha' }, '  Alpha sentence.  ', 'https://example.test/alpha', 10);
  await repository.synchronize();
  const ctxOnly = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'record').at(-1);
  expect(ctxOnly.sourceRevision).toBe(0);
  expect(ctxOnly.payload.event.context).toBe('Alpha sentence.');
  expect(ctxOnly.payload.event).not.toHaveProperty('url');

  // Enable URLs too: safe HTTP(S) URL included, credentials and non-HTTP(S) schemes stripped.
  await repository.setSourcePrivacy({ syncContext: true, syncURLs: true });
  expect(await repository.status()).toMatchObject({ syncContext: true, syncURLs: true });
  await repository.saveWord('alpha', { ...definition, word: 'alpha' }, 'Second alpha.', 'https://example.test/article?id=1#sec', 20);
  await repository.saveWord('alpha', { ...definition, word: 'alpha' }, 'Creds alpha.', 'https://alice:secret@example.test/private', 30);
  await repository.saveWord('alpha', { ...definition, word: 'alpha' }, 'Local file alpha.', 'file:///Users/alice/secret.html', 40);
  await repository.synchronize();
  const records = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'record');
  expect(records.at(-3).payload.event).toMatchObject({ context: 'Second alpha.', url: 'https://example.test/article?id=1#sec' });
  expect(records.at(-2).payload.event.context).toBe('Creds alpha.');
  expect(records.at(-2).payload.event).not.toHaveProperty('url');
  expect(records.at(-1).payload.event.context).toBe('Local file alpha.');
  expect(records.at(-1).payload.event).not.toHaveProperty('url');
});

it('handles enrichSource backfill, direct local source enrichment, and remote enrichment pulls cleanly', async () => {
  const api = fixture({ sourcePrivacyCap: true });
  const repository = new CloudVocabulary(new VocabularyDB('enrich-' + crypto.randomUUID()), api.client);
  await repository.activateAccount();
  // Save while source sync is OFF.
  await repository.saveWord('charge', { ...definition, word: 'charge' }, 'Please charge the battery.', 'https://example.test/battery', 10);
  await repository.synchronize();
  const [entry] = await repository.getAllWords(true);
  const eventId = entry.study!.events[0];
  expect(api.events.get(entry.id!)?.[0]).toMatchObject({ context: '', url: '' });

  // Enable context only and backfill: sends enrichSource with context only.
  await repository.setSourcePrivacy({ syncContext: true, syncURLs: false });
  expect(await repository.backfillSources()).toBe(1);
  await repository.synchronize();
  const firstEnrich = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'enrichSource').at(-1);
  expect(firstEnrich).toMatchObject({
    entryId: entry.id,
    kind: 'enrichSource',
    sourceRevision: 0,
    payload: { events: [{ id: eventId, context: 'Please charge the battery.' }] },
  });
  expect(firstEnrich.payload.events[0]).not.toHaveProperty('url');
  expect(await repository.backfillSources()).toBe(0);

  // Enable URLs too and backfill: sends enrichSource with URL only (context already synced).
  await repository.setSourcePrivacy({ syncContext: true, syncURLs: true });
  expect(await repository.backfillSources()).toBe(1);
  await repository.synchronize();
  const secondEnrich = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'enrichSource').at(-1);
  expect(secondEnrich.payload.events[0]).toEqual({ id: eventId, url: 'https://example.test/battery' });
  expect(api.events.get(entry.id!)?.[0]).toMatchObject({ context: 'Please charge the battery.', url: 'https://example.test/battery' });

  // Direct local source enrichment updates local record and sends enrichSource with sanitized URL.
  await repository.enrichSource(entry.id!, eventId, { context: 'Updated charge context.', url: 'https://example.test/updated' });
  await repository.synchronize();
  const directEnrich = api.calls.map(body => JSON.parse(body)).filter(op => op.kind === 'enrichSource').at(-1);
  expect(directEnrich.payload.events[0]).toEqual({ id: eventId, context: 'Updated charge context.', url: 'https://example.test/updated' });
  expect((await repository.getWord('charge'))?.history[0]).toMatchObject({ context: 'Updated charge context.', url: 'https://example.test/updated' });

  // Another client pulling after remote enrichment merges remote sources into an initially empty local record.
  const secondClient = new CloudVocabulary(new VocabularyDB('enrich-pull-' + crypto.randomUUID()), api.client);
  api.expose();
  api.setServerPrivacy(false, false);
  await secondClient.activateAccount();
  expect((await secondClient.getWord('charge'))?.history[0]).toMatchObject({ context: '', url: '' });
  api.setServerPrivacy(true, true);
  api.states.get(entry.id!)!.version++;
  await secondClient.synchronize();
  expect((await secondClient.getWord('charge'))?.history[0]).toMatchObject({
    context: 'Updated charge context.',
    url: 'https://example.test/updated',
  });
});

it('strips unsent sources when consent is revoked, blocks stale frozen source requests, and clears cloud sources idempotently', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const api = fixture({ sourcePrivacyCap: true });
    const repository = new CloudVocabulary(new VocabularyDB('revoke-' + crypto.randomUUID()), api.client);
    await repository.activateAccount();
    await repository.setSourcePrivacy({ syncContext: true, syncURLs: true });

    // Unsent record queued while paused -> consent turned off before sync -> zero source leak, count still syncs.
    await repository.pause();
    await repository.saveWord('unsent', { ...definition, word: 'unsent' }, 'Secret unsent context.', 'https://example.test/secret', 10);
    await repository.setSourcePrivacy({ syncContext: false, syncURLs: false });
    await repository.setEnabled(true);
    const unsentRecord = api.calls.map(body => JSON.parse(body)).find(op => op.kind === 'record');
    expect(unsentRecord.sourceRevision).toBeUndefined();
    expect(unsentRecord.payload.event).not.toHaveProperty('context');
    expect(unsentRecord.payload.event).not.toHaveProperty('url');

    // Clear uploaded sources: retries same requestId after lost reply, bumps sourceRevision, keeps local sources intact.
    await repository.setSourcePrivacy({ syncContext: true, syncURLs: true });
    api.dropClear();
    await expect(repository.clearUploadedSources()).rejects.toThrow('clear response lost');
    expect(await repository.status()).toMatchObject({ enabled: false, syncContext: false, syncURLs: false, sourceRemovalPending: true });
    await expect(repository.setEnabled(true)).rejects.toThrow();
    await repository.clearUploadedSources();
    expect(api.clearCalls).toHaveLength(2);
    expect(api.clearCalls[0]).toEqual(api.clearCalls[1]);
    expect(await repository.status()).toMatchObject({ enabled: false, syncContext: false, syncURLs: false, sourceRemovalPending: false });
    expect((await repository.getWord('unsent'))?.history[0]).toMatchObject({
      context: 'Secret unsent context.',
      url: 'https://example.test/secret',
    });

    // Frozen in-flight source request blocked without resending when consent is revoked before retry.
    await repository.setSourcePrivacy({ syncContext: true, syncURLs: true });
    await repository.setEnabled(true);
    await repository.saveWord('unsent', { ...definition, word: 'unsent' }, 'Frozen context.', 'https://example.test/frozen', 20);
    api.drop();
    await expect(repository.synchronize()).rejects.toThrow('response lost');
    const callsBeforeRevoke = api.calls.length;
    await repository.setSourcePrivacy({ syncContext: false, syncURLs: false });
    vi.setSystemTime(Date.now() + 31_000);
    await expect(repository.synchronize()).rejects.toThrow('SOURCE_CONSENT_CHANGED');
    expect(api.calls).toHaveLength(callsBeforeRevoke);
    expect(await repository.status()).toMatchObject({ enabled: false, conflicts: 1, failure: 'SOURCE_CONSENT_CHANGED' });
  } finally { vi.useRealTimers(); }
});

it('round-trips local study preferences through JSON export/import while keeping study out of cloud sync', async () => {
  const richDef = {
    word: 'charge',
    phonetics: [],
    meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: 'ask for payment' }, { definition: 'supply power' }] }],
  };
  const chargedDef = {
    word: 'charged',
    phonetics: [],
    meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: 'supplied power' }] }],
  };
  const api = fixture();
  const source = new CloudVocabulary(new VocabularyDB('study-export-' + crypto.randomUUID()), api.client);
  await source.saveWord('charge', richDef, 'Please charge the battery.', 'https://power.test/a', 100);
  await source.saveWord('charge', richDef, 'They charge a fee.', 'https://fee.test/b', 200);
  await source.saveWord('charged', chargedDef, 'She charged the phone.', 'https://power.test/c', 300);
  await source.saveWord('plain', { ...definition, word: 'plain' }, 'A plain note.', 'https://plain.test', 400);

  const entries = await source.getAllWords(true);
  const charge = entries.find(w => w.word === 'charge')!;
  const charged = entries.find(w => w.word === 'charged')!;
  const scope = charge.study!.scope;

  await source.changeStudy({ type: 'STUDY_EDIT', scope, entryId: charge.id!, edit: { kind: 'sentence', event: charge.study!.events[0], previous: null, sentence: 'Charge the battery now.' } });
  await source.changeStudy({ type: 'STUDY_EDIT', scope, entryId: charge.id!, edit: { kind: 'pin', event: charge.study!.events[0], enabled: true } });
  await source.changeStudy({ type: 'STUDY_EDIT', scope, entryId: charge.id!, edit: { kind: 'sense', event: charge.study!.events[0], meaning: 'supply power' } });
  await source.changeStudy({ type: 'STUDY_EDIT', scope, entryId: charge.id!, edit: { kind: 'sense', event: charge.study!.events[1], meaning: 'ask for payment' } });
  await source.changeStudy({ type: 'STUDY_EDIT', scope, entryId: charge.id!, edit: { kind: 'link', other: charged.id!, enabled: true } });

  const exported = await source.exportData();
  const parsed = JSON.parse(exported);
  expect(parsed.find((w: { word: string }) => w.word === 'plain')).not.toHaveProperty('study');
  expect(parsed.find((w: { word: string }) => w.word === 'charge').study).toEqual({
    pinned: 0,
    senses: { '0': 'supply power', '1': 'ask for payment' },
    sentences: { '0': 'Charge the battery now.' },
    linked: ['charged'],
  });
  expect(parsed.find((w: { word: string }) => w.word === 'charged').study).toEqual({
    linked: ['charge'],
  });

  // Import into a brand new local repository and verify full restoration.
  const restored = new CloudVocabulary(new VocabularyDB('study-import-' + crypto.randomUUID()), api.client);
  await restored.importData(exported);
  const restoredWords = await restored.getAllWords(true);
  const restoredCharge = restoredWords.find(w => w.word === 'charge')!;
  const restoredCharged = restoredWords.find(w => w.word === 'charged')!;
  expect(restoredCharge.study?.pinned).toBe(restoredCharge.study?.events[0]);
  expect(restoredCharge.study?.sentences?.[restoredCharge.study.events[0]]).toBe('Charge the battery now.');
  expect(restoredCharge.study?.senses?.[restoredCharge.study.events[0]]).toBe('supply power');
  expect(restoredCharge.study?.senses?.[restoredCharge.study.events[1]]).toBe('ask for payment');
  expect(restoredCharge.study?.linked).toEqual([restoredCharged.id]);
  expect(restoredCharged.study?.linked).toEqual([restoredCharge.id]);
  expect((await restored.review(loadReview)).card?.examples[0]).toMatchObject({
    sentence: 'Charge the battery now.',
    meaning: 'supply power',
    chosenMeaning: true,
  });
  expect(await restored.exportData()).toBe(exported);

  // Importing into an account partition restores study locally without leaking study into cloud sync outbox.
  const accountStore = new CloudVocabulary(new VocabularyDB('study-account-' + crypto.randomUUID()), api.client);
  await accountStore.activateAccount();
  await accountStore.importData(exported);
  await accountStore.synchronize();
  expect(api.calls.join('')).not.toContain('Charge the battery now.');
  expect(api.calls.join('')).not.toContain('"study"');
  expect(api.calls.join('')).not.toContain('"pinned"');
  expect(api.calls.join('')).not.toContain('"linked"');
  const acctCharge = (await accountStore.getAllWords(true)).find(w => w.word === 'charge')!;
  expect(acctCharge.study?.sentences?.[acctCharge.study.events[0]]).toBe('Charge the battery now.');
});

it('rejects malformed and prototype-polluting study backup payloads atomically while remaining backward compatible with legacy backups', async () => {
  const api = fixture();
  const store = new CloudVocabulary(new VocabularyDB('study-security-' + crypto.randomUUID()), api.client);
  await store.importData(JSON.stringify(legacy));
  const baseline = await store.exportData();

  const baseEntry = {
    word: 'charge',
    count: 1,
    createdAt: 10,
    updatedAt: 10,
    history: [{
      timestamp: 10,
      context: 'Please charge the battery.',
      url: 'https://example.test',
      definition: { word: 'charge', phonetics: [], meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: 'supply power' }] }] },
    }],
  };

  const badPayloads = [
    // __proto__ at top level of study
    `[${JSON.stringify(baseEntry).slice(0, -1)},"study":{"__proto__":{"polluted":true}}}]`,
    // __proto__ inside study.sentences
    `[${JSON.stringify(baseEntry).slice(0, -1)},"study":{"sentences":{"__proto__":"I charge it."}}}]`,
    // __proto__ inside study.senses
    `[${JSON.stringify(baseEntry).slice(0, -1)},"study":{"senses":{"__proto__":"supply power"}}}]`,
    // constructor/prototype keys inside study
    JSON.stringify([{ ...baseEntry, study: { constructor: {} } }]),
    // unknown key on study
    JSON.stringify([{ ...baseEntry, study: { scope: 'injected' } }]),
    // out-of-range pinned index
    JSON.stringify([{ ...baseEntry, study: { pinned: 5 } }]),
    // sentence missing target word
    JSON.stringify([{ ...baseEntry, study: { sentences: { '0': 'Missing target word here.' } } }]),
    // sense not in snapshot definition
    JSON.stringify([{ ...baseEntry, study: { senses: { '0': 'invented meaning' } } }]),
    // non-array linked
    JSON.stringify([{ ...baseEntry, study: { linked: 'charged' } }]),
  ];

  for (const payload of badPayloads) {
    await expect(store.importData(payload)).rejects.toThrow(/Invalid data format/);
  }
  expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  expect(await store.exportData()).toBe(baseline);
});

it('merges imported study preferences onto timestamp-reordered histories without clobbering existing pins', async () => {
  const richDef = {
    word: 'charge',
    phonetics: [],
    meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: 'ask for payment' }, { definition: 'supply power' }] }],
  };
  const store = new CloudVocabulary(new VocabularyDB('study-merge-' + crypto.randomUUID()), fixture().client);
  await store.saveWord('charge', richDef, 'They charge a fee.', 'https://fee.test', 200);
  const [existing] = await store.getAllWords(true);
  await store.changeStudy({
    type: 'STUDY_EDIT',
    scope: existing.study!.scope,
    entryId: existing.id!,
    edit: { kind: 'pin', event: existing.study!.events[0], enabled: true },
  });
  const existingEventId = existing.study!.events[0];

  const backup = JSON.stringify([{
    word: 'charge',
    count: 1,
    createdAt: 100,
    updatedAt: 100,
    history: [{ timestamp: 100, context: 'Please charge the battery.', url: 'https://power.test', definition: richDef }],
    study: {
      pinned: 0,
      senses: { '0': 'supply power' },
      sentences: { '0': 'Charge the battery first.' },
    },
  }]);
  await store.importData(backup);
  const [merged] = await store.getAllWords(true);
  expect(merged.history.map(h => h.timestamp)).toEqual([100, 200]);
  const importedEventId = merged.study!.events[0];
  expect(merged.study!.events[1]).toBe(existingEventId);
  // Existing pin is preserved on merge; imported sentence & sense follow the reordered encounter ID.
  expect(merged.study?.pinned).toBe(existingEventId);
  expect(merged.study?.sentences?.[importedEventId]).toBe('Charge the battery first.');
  expect(merged.study?.senses?.[importedEventId]).toBe('supply power');
});
