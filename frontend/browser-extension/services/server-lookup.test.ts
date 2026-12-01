import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { LookupCache, fieldFresh, MAX_AGE } from './lookup-cache';
import { ServerLookup } from './server-lookup';
import { CATEGORY_KEYS, CATEGORY_LABELS, ENTRY_PATH, type EntryReply, type Catalog } from '../../../contracts/dictionary-lookup';
const version = 'a'.repeat(64);
const reply = (word = 'fixture'): EntryReply => ({ schemaVersion: 1, word, bundleVersion: version,
  definition: { status: 'found', data: { word, source: 'wordnet', phonetics: [], meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'A fixture.' }] }] } },
  translation: { status: 'found', data: { text: '测试', target: 'zh-CN', source: 'magpie' } },
  phonetics: { status: 'found', data: { us: '/test/' } }, categories: { status: 'found', data: [] } });
const catalog: Catalog = { schemaVersion: 1, bundleVersion: version, entries: 1,
  versions: { rememberme: 'b'.repeat(24), wordnet: '3.1', ipa: 'ipa', categories: 'categories' }, membership: {},
  categories: CATEGORY_KEYS.map(category => ({ category, label: CATEGORY_LABELS[category], covered: 0, target: 1, excluded: 0, sourceUrl: 'https://example.com/list' })) };
const stores: LookupCache[] = [];
const store = (name = 'fixture-' + crypto.randomUUID(), limit = 5000, bytes = 20 * 1024 * 1024) => { const cache = new LookupCache(name, limit, bytes); stores.push(cache); return cache; };
beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); vi.stubGlobal('IDBKeyRange', IDBKeyRange); });
afterEach(async () => { vi.restoreAllMocks(); for (const c of stores.splice(0)) await c.close(); vi.unstubAllGlobals(); });
it('persists, expires and evicts both by count and bytes without touching vocabulary', async () => {
  const name = 'persistence', cache = store(name, 2);
  await cache.put(reply()); expect((await cache.get('fixture'))?.reply).toEqual(reply()); await cache.close();
  const reopened = store(name, 2); expect((await reopened.get('fixture'))?.reply).toEqual(reply());
  const base = Date.now(); const clock = vi.spyOn(Date, 'now').mockReturnValue(base + 10);
  await reopened.put(reply('apple')); clock.mockReturnValue(base + 20); await reopened.put(reply('banana'));
  expect(await reopened.get('fixture')).toBeUndefined(); expect(await reopened.get('banana')).toBeDefined();
  const tiny = store(undefined, 100, 1); await tiny.put(reply()); expect(await tiny.get('fixture')).toBeUndefined();
  const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + MAX_AGE + 1);
  expect((await reopened.get('banana'))?.reply.definition.status).toBe('unavailable');
});
it('preserves failed fields with their original age and version and expires negative results', async () => {
  const cache = store(); await cache.put(reply()); const old = (await cache.get('fixture'))!;
  const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 60_000);
  const next = reply(); next.bundleVersion = 'c'.repeat(64); next.definition = { status: 'unavailable' }; next.phonetics = { status: 'not_found' };
  await cache.put(next); const saved = (await cache.get('fixture'))!;
  expect(saved.times.definition).toBe(old.times.definition); expect(saved.versions.definition).toBe(version);
  expect(fieldFresh(saved, 'definition', next.bundleVersion)).toBe(false);
  expect(saved.reply.definition).toEqual(old.reply.definition);
  expect(fieldFresh(saved, 'phonetics', next.bundleVersion, now + 360_001)).toBe(false);
});
it('coalesces three fields and cancels one subscriber without aborting the others', async () => {
  let finish!: (v: EntryReply) => void; let networkSignal!: AbortSignal;
  const request = vi.fn(async (path: string, _method: string, _body: unknown, signal?: AbortSignal) => {
    if (path !== ENTRY_PATH) return catalog;
    networkSignal = signal!; return new Promise<EntryReply>(resolve => { finish = resolve; });
  });
  const service = new ServerLookup({ request } as never, store()), cancel = new AbortController();
  const a = service.definition('fixture', cancel.signal), rejected = expect(a).rejects.toThrow('cancel');
  const b = service.translation('fixture'), c = service.phonetics('fixture');
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  cancel.abort(); await rejected; expect(networkSignal.aborted).toBe(false);
  finish(reply()); expect(await b).toEqual(reply().translation.status === 'found' ? { text: '测试', target: 'zh-CN', source: 'magpie' } : null);
  expect(await c).toEqual({ us: '/test/' });
  expect(request.mock.calls.filter(c => c[0] === ENTRY_PATH)).toHaveLength(1);
  await service.cache.flush(); await service.definition('fixture');
  expect(request.mock.calls.filter(c => c[0] === ENTRY_PATH)).toHaveLength(1);
});
it('returns stale cached data on network failure but never caches malformed replies as misses', async () => {
  const cache = store(); await cache.put(reply());
  const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 8 * 86_400_000);
  const request = vi.fn().mockRejectedValue(new Error('offline'));
  const service = new ServerLookup({ request }, cache), preview = vi.fn();
  expect(await service.translation('fixture', undefined, preview)).toEqual({ text: '测试', target: 'zh-CN', source: 'magpie' });
  expect(preview).toHaveBeenCalledOnce();
  request.mockResolvedValue({ ...reply('apple'), word: 'wrong' });
  await expect(service.entry('apple')).rejects.toThrow('Invalid');
  expect(await cache.get('apple')).toBeUndefined();
});
it('aborts the network when all subscribers cancel', async () => {
  let networkSignal!: AbortSignal;
  const request = vi.fn((_p, _m, _b, signal) => { networkSignal = signal; return new Promise(() => {}); });
  const service = new ServerLookup({ request } as never, store()), controller = new AbortController();
  const pending = service.entry('fixture', controller.signal), rejected = expect(pending).rejects.toThrow('cancel');
  await vi.waitFor(() => expect(networkSignal).toBeDefined()); controller.abort(); await rejected;
  expect(networkSignal.aborted).toBe(true);
});
