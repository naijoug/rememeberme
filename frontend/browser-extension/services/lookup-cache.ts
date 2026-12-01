import { LOOKUP_SERVICE_ORIGIN } from '~/config/backend';
import { validEntryReply, validCatalog, type EntryReply, type Catalog } from '../../../contracts/dictionary-lookup';
export const LOOKUP_CACHE_DB = 'rememberme-lookup-cache-v1';
export const MAX_AGE = 30 * 86_400_000;
export const fields = ['definition', 'translation', 'phonetics', 'categories'] as const;
type Name = typeof fields[number];
export interface CachedEntry { key: string; reply: EntryReply; times: Record<Name, number>; versions: Record<Name, string>; lastUsed: number; bytes: number }
export interface CachedCatalog { catalog: Catalog; timestamp: number }
export const lookupCacheKey = (word: string) => JSON.stringify([LOOKUP_SERVICE_ORIGIN, 1, 'zh-CN', word]);
const catalogKey = LOOKUP_SERVICE_ORIGIN + ':catalog:v1';
export function fieldFresh(e: CachedEntry, name: Name, version?: string, now = Date.now()): boolean {
  const f = e.reply[name];
  if (f.status === 'unavailable' || version && e.versions[name] !== version) return false;
  const ttl = f.status === 'not_found' ? 300_000 : name === 'translation' && e.reply.translation.status === 'found'
    && e.reply.translation.data.source === 'mymemory' ? 3_600_000 : 7 * 86_400_000;
  return now - e.times[name] < ttl;
}
function valid(e: CachedEntry | undefined, word: string): e is CachedEntry {
  return !!e && e.key === lookupCacheKey(word) && validEntryReply(e.reply) && e.reply.word === word
    && !!e.times && !!e.versions && fields.every(k => Number.isFinite(e.times[k]) && e.times[k] >= 0 && e.times[k] <= Date.now() && typeof e.versions[k] === 'string')
    && Number.isFinite(e.lastUsed) && Number.isSafeInteger(e.bytes) && e.bytes > 0;
}
function usable(e: CachedEntry): CachedEntry {
  const value = structuredClone(e);
  for (const k of fields) if (Date.now() - value.times[k] >= (value.reply[k].status === 'not_found' ? 300_000 : MAX_AGE)) value.reply[k] = { status: 'unavailable' };
  return value;
}
export class LookupCache {
  private connection?: Promise<IDBDatabase>;
  private writes = Promise.resolve();
  private memory = new Map<string, CachedEntry>();
  constructor(private name = LOOKUP_CACHE_DB, private limit = 5000, private byteLimit = 20 * 1024 * 1024) {}
  private open(): Promise<IDBDatabase> {
    if (!this.connection) this.connection = new Promise<IDBDatabase>((resolve, reject) => {
      let done = false;
      const request = indexedDB.open(this.name, 1);
      const timer = setTimeout(() => { done = true; reject(new Error('Lookup cache unavailable')); }, 1000);
      request.onupgradeneeded = () => {
        if (done) { request.transaction?.abort(); return; }
        const entries = request.result.createObjectStore('entries', { keyPath: 'key' });
        entries.createIndex('lastUsed', 'lastUsed'); request.result.createObjectStore('metadata');
      };
      request.onerror = request.onblocked = () => { done = true; clearTimeout(timer); reject(new Error('Lookup cache unavailable')); };
      request.onsuccess = () => {
        if (done) { request.result.close(); return; } done = true; clearTimeout(timer);
        request.result.onversionchange = () => { request.result.close(); this.connection = undefined; this.memory.clear(); };
        resolve(request.result);
      };
    }).catch(error => { this.connection = undefined; throw error; });
    return this.connection;
  }
  private async tx<T>(mode: IDBTransactionMode, work: (entries: IDBObjectStore, metadata: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['entries', 'metadata'], mode); let request: IDBRequest<T> | void;
      const timer = setTimeout(() => { tx.abort(); reject(new Error('Lookup cache timed out')); }, 2000);
      tx.oncomplete = () => { clearTimeout(timer); resolve(request?.result as T); };
      tx.onabort = tx.onerror = () => { clearTimeout(timer); reject(tx.error ?? new Error('Lookup cache failed')); };
      try { request = work(tx.objectStore('entries'), tx.objectStore('metadata')); } catch (error) { tx.abort(); reject(error); }
    });
  }
  private async bounded<T>(work: Promise<T>): Promise<T | undefined> {
    let timer: ReturnType<typeof setTimeout>;
    return Promise.race([work, new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), 150); })])
      .catch(() => undefined).finally(() => clearTimeout(timer));
  }
  private enqueue(fn: () => Promise<unknown>) { this.writes = this.writes.then(fn).then(() => {}, () => {}); }
  async get(word: string): Promise<CachedEntry | undefined> {
    let e = this.memory.get(word);
    if (!valid(e, word)) e = await this.bounded(this.tx<CachedEntry>('readonly', entries => entries.get(lookupCacheKey(word))));
    if (!valid(e, word)) return;
    e = usable(e); this.remember(e);
    const touchedAt = Date.now();
    this.enqueue(() => this.tx('readwrite', entries => {
      const req = entries.get(lookupCacheKey(word));
      req.onsuccess = () => { if (valid(req.result, word)) entries.put({ ...req.result, lastUsed: touchedAt }); };
    }));
    return structuredClone(e);
  }
  private remember(e: CachedEntry) {
    this.memory.delete(e.reply.word); this.memory.set(e.reply.word, structuredClone(e));
    while (this.memory.size > Math.min(256, this.limit)) this.memory.delete(this.memory.keys().next().value!);
  }
  async put(reply: EntryReply): Promise<void> {
    if (!validEntryReply(reply)) return;
    reply = structuredClone(reply);
    // Serialize read/merge/write; a failed field never resets another field's age or version.
    this.enqueue(() => this.tx('readwrite', (entries, meta) => {
      const key = lookupCacheKey(reply.word), request = entries.get(key);
      request.onsuccess = () => {
        const old: CachedEntry | undefined = valid(request.result, reply.word) ? request.result : undefined;
        const now = Date.now();
        const next: CachedEntry = { key, reply: structuredClone(reply), times: {} as CachedEntry['times'], versions: {} as CachedEntry['versions'], lastUsed: now, bytes: 0 };
        for (const name of fields) {
          if (reply[name].status === 'unavailable' && old) {
            Object.assign(next.reply, { [name]: old.reply[name] }); next.times[name] = old.times[name]; next.versions[name] = old.versions[name];
          } else { next.times[name] = now; next.versions[name] = reply.bundleVersion; }
        }
        next.bytes = new TextEncoder().encode(JSON.stringify({ reply: next.reply, times: next.times, versions: next.versions })).length;
        const statsRequest = meta.get('stats');
        statsRequest.onsuccess = () => {
          const stats = statsRequest.result ?? { count: 0, bytes: 0 };
          stats.count += request.result ? 0 : 1; stats.bytes += next.bytes - (request.result?.bytes ?? 0);
          entries.put(next);
          const cursor = entries.index('lastUsed').openCursor();
          cursor.onsuccess = () => {
            const row = cursor.result;
            if (row && (stats.count > this.limit || stats.bytes > this.byteLimit)) {
              stats.count--; stats.bytes -= row.value.bytes; row.delete(); this.memory.delete(row.value.reply.word); row.continue();
            } else { meta.put(stats, 'stats'); }
          };
        };
      };
    }));
    await this.writes; this.memory.delete(reply.word);
  }
  async catalog(): Promise<CachedCatalog | undefined> {
    const c = await this.bounded(this.tx<CachedCatalog>('readonly', (_, meta) => meta.get(catalogKey)));
    return c && validCatalog(c.catalog) && Number.isFinite(c.timestamp) && c.timestamp <= Date.now() ? c : undefined;
  }
  putCatalog(catalog: Catalog): Promise<void> {
    if (validCatalog(catalog)) this.enqueue(() => this.tx('readwrite', (_, meta) => { meta.put({ catalog, timestamp: Date.now() }, catalogKey); }));
    return this.writes;
  }
  async flush() { await this.writes; }
  async close() { await this.flush(); (await this.connection?.catch(() => undefined))?.close(); this.connection = undefined; this.memory.clear(); }
}
export const lookupCache = new LookupCache();
