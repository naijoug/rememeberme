/** Shared server dictionary/cache first; missing fields use the existing public fallback. */
import type { Definition } from '~/types';
import { isDefinition } from './definition-utils';
import { serverLookup } from './server-lookup';
import { DEFINITION_SERVICE_MS } from '../../../contracts/dictionary-lookup';
const defaultLookup = (word: string, signal?: AbortSignal, preview?: (value: Definition) => void) => serverLookup.definition(word, signal, preview);
import { publicLookupClient, type PublicLookupClient } from './public-lookup';
import { isEnglishWord } from './word-utils';
import { SharedLookup } from './shared-lookup';

type CacheEntry = { definition: Definition; timestamp: number };
export class DictionaryService {
  private readonly CACHE_DURATION_MS = 24 * 60 * 60 * 1000;
  private cache = new Map<string, CacheEntry>();
  private pending = new SharedLookup<Definition>(DEFINITION_SERVICE_MS, 'The dictionary is taking too long. Please try again.');
  constructor(private readonly localLookup = defaultLookup,
    private readonly backend: Pick<PublicLookupClient, 'request'> = publicLookupClient) {}

  async getDefinition(input: string, signal?: AbortSignal, preview?: (value: Definition) => void): Promise<Definition> {
    signal?.throwIfAborted();
    const word = input.trim().toLowerCase();
    if (!isEnglishWord(word) || word.length > 500) throw new Error('Select one English word to look up.');
    const key = word;
    const cached = this.cache.get(key);
    if (this.localLookup !== defaultLookup && cached && Date.now() - cached.timestamp < this.CACHE_DURATION_MS) return cached.definition;
    return this.pending.run(key, async requestSignal => {
      const definition = await this.lookup(word, requestSignal, preview);
      requestSignal.throwIfAborted();
      for (const [name, entry] of this.cache) if (Date.now() - entry.timestamp >= this.CACHE_DURATION_MS) this.cache.delete(name);
      this.cache.delete(key); this.cache.set(key, { definition, timestamp: Date.now() });
      while (this.cache.size > 500) this.cache.delete(this.cache.keys().next().value!);
      return definition;
    }, signal);
  }

  private async lookup(word: string, signal: AbortSignal, preview?: (value: Definition) => void): Promise<Definition> {
    try {
      const local = await this.localLookup(word, signal, preview);
      signal.throwIfAborted();
      if (local) return local;
    } catch { signal.throwIfAborted(); /* Entry failures may recover through the existing public route. */ }
    const reply = await this.backend.request<{ definition: unknown }>('/api/v1/public/lookup/dictionary', 'POST', { word }, signal);
    signal.throwIfAborted();
    if (!isDefinition(reply.definition) || !['dictionary-api', 'wordnet'].includes(reply.definition.source ?? '')) throw new Error('The lookup service returned an invalid definition.');
    if (this.localLookup === defaultLookup) void serverLookup.saveFallback(word, 'definition', reply.definition);
    return reply.definition;
  }
}
export const dictionaryService = new DictionaryService();
