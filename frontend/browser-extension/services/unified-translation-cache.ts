import { TranslationCache, translationCacheKey, type TranslationCacheEntry } from './translation-cache';
import { lookupCache } from './lookup-cache';
import { serverLookup } from './server-lookup';
import type { Translation } from '~/types';

/** Read old cache without migration or writes; all new results use the bounded shared cache. */
export class UnifiedTranslationCache {
  private legacy = new TranslationCache(undefined, undefined, undefined, 150, true);
  async get(word: string): Promise<TranslationCacheEntry | undefined> {
    const entry = await lookupCache.get(word);
    if (entry?.reply.translation.status === 'found') return { key: translationCacheKey(word), word, format: 1,
      translation: entry.reply.translation.data, timestamp: entry.times.translation, lastUsed: entry.lastUsed };
    return this.legacy.get(word);
  }
  put(word: string, translation: Translation): void { void serverLookup.saveFallback(word, 'translation', translation); }
}

export const unifiedTranslationCache = new UnifiedTranslationCache();
