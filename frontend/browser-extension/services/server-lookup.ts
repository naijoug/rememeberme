import { ENTRY_PATH, CATALOG_PATH, ENTRY_TIMEOUT_MS, validEntryReply, validCatalog, lookupWord,
  type EntryReply, type Catalog, type Field } from '../../../contracts/dictionary-lookup';
import type { Definition, Translation, PhoneticTranscriptions } from '~/types';
import { publicLookupClient } from './public-lookup';
import { LookupCache, lookupCache, fields, fieldFresh } from './lookup-cache';
import { SharedLookup } from './shared-lookup';

export class ServerLookup {
  private pending = new SharedLookup<EntryReply>(ENTRY_TIMEOUT_MS + 300, 'Dictionary service timed out.');
  private catalogs = new SharedLookup<Catalog>(4000, 'Word lists are unavailable.');
  private current?: Catalog;
  private observedVersion?: string;
  private catalogAttempt = 0;
  private backoff = new Map<string, number>();
  constructor(private client: Pick<typeof publicLookupClient, 'request'> = publicLookupClient, readonly cache: LookupCache = lookupCache) {}
  async catalog(signal?: AbortSignal): Promise<Catalog> {
    return this.catalogs.run('catalog', async signal => {
      const cached = await this.cache.catalog();
      if (cached && Date.now() - cached.timestamp < 86_400_000 && (!this.observedVersion || cached.catalog.bundleVersion === this.observedVersion)) {
        this.current = cached.catalog; return cached.catalog;
      }
      if (Date.now() - this.catalogAttempt < 60_000) {
        if (cached) return cached.catalog;
        throw new Error('Word lists are unavailable. Please try again shortly.');
      }
      this.catalogAttempt = Date.now();
      try {
        const value = await this.client.request<unknown>(CATALOG_PATH, 'GET', undefined, signal);
        if (!validCatalog(value)) throw new Error('Invalid word list catalog');
        signal.throwIfAborted(); this.current = value; void this.cache.putCatalog(value); return value;
      } catch (error) { signal.throwIfAborted(); if (cached) { this.current = cached.catalog; return cached.catalog; } throw error; }
    }, signal);
  }
  async entry(input: string, signal?: AbortSignal, preview?: (reply: EntryReply) => void): Promise<EntryReply> {
    const word = input.trim().toLowerCase();
    if (!lookupWord(word)) throw new Error('Select one English word.');
    const cached = await this.cache.get(word); signal?.throwIfAborted();
    if (cached) {
      preview?.(cached.reply);
      if (fields.every(k => fieldFresh(cached, k, this.observedVersion ?? this.current?.bundleVersion))) return cached.reply;
      if (Date.now() < (this.backoff.get(word) ?? 0)) return cached.reply;
    }
    return this.pending.run(word, async requestSignal => {
      try {
        const reply = await this.client.request<unknown>(ENTRY_PATH, 'POST', { word, target: 'zh-CN' }, requestSignal);
        if (!validEntryReply(reply) || reply.word !== word) throw new Error('Invalid dictionary response');
        requestSignal.throwIfAborted(); this.backoff.delete(word); this.observedVersion = reply.bundleVersion;
        // Cache persistence is best-effort and never delays the visible network result.
        void this.cache.put(reply);
        if (!this.current || this.current.bundleVersion !== reply.bundleVersion) {
          // A catalog request is independent of this word, but only triggered by user lookup.
          void this.catalog().catch(() => {});
        }
        if (cached) for (const key of fields) if (reply[key].status === 'unavailable' && cached.reply[key].status === 'found') Object.assign(reply, { [key]: cached.reply[key] });
        return reply;
      } catch (error) {
        requestSignal.throwIfAborted();
        this.backoff.delete(word); this.backoff.set(word, Date.now() + 60_000);
        if (this.backoff.size > 256) this.backoff.delete(this.backoff.keys().next().value!);
        if (cached && fields.some(k => cached.reply[k].status === 'found')) return cached.reply;
        throw error;
      }
    }, signal);
  }
  async definition(word: string, signal?: AbortSignal, preview?: (value: Definition) => void): Promise<Definition | null> {
    const value = (await this.entry(word, signal, reply => { if (reply.definition.status === 'found') preview?.(reply.definition.data); })).definition; return value.status === 'found' ? value.data : null;
  }
  async translation(word: string, signal?: AbortSignal, preview?: (value: Translation) => void): Promise<Translation | null> {
    const value = (await this.entry(word, signal, reply => { if (reply.translation.status === 'found') preview?.(reply.translation.data); })).translation;
    return value.status === 'found' ? value.data : null;
  }
  async phonetics(word: string, signal?: AbortSignal, preview?: (value: PhoneticTranscriptions) => void): Promise<PhoneticTranscriptions> {
    const value = (await this.entry(word, signal, reply => { if (reply.phonetics.status === 'found') preview?.(reply.phonetics.data); })).phonetics;
    if (value.status === 'unavailable') throw new Error('Phonetic data is unavailable. Please retry.');
    return value.status === 'found' ? value.data : {};
  }
  async saveFallback<K extends 'definition' | 'translation'>(word: string, name: K, data: EntryReply[K] extends Field<infer T> ? T : never) {
    const old = await this.cache.get(word);
    const reply: EntryReply = { schemaVersion: 1, word, bundleVersion: old?.reply.bundleVersion ?? '0'.repeat(64),
      definition: { status: 'unavailable' }, translation: { status: 'unavailable' }, phonetics: { status: 'unavailable' }, categories: { status: 'unavailable' } };
    Object.assign(reply, { [name]: { status: 'found', data } }); await this.cache.put(reply);
  }
}
export const serverLookup = new ServerLookup();
