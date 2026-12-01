import type { PhoneticTranscriptions, Translation, BackgroundResponse } from '~/types';
interface CachedWord { phonetics?: PhoneticTranscriptions; translation?: Translation }
/** Internal pages request cached fields only. This message can never perform network I/O. */
export async function readCachedWord(word: string): Promise<CachedWord> {
  let timer: ReturnType<typeof setTimeout>;
  try {
    const result = await Promise.race([
      browser.runtime.sendMessage({ type: 'LOOKUP_CACHE_ONLY', word }) as Promise<BackgroundResponse<CachedWord>>,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Cache unavailable')), 2000); }),
    ]);
    return result.success ? result.data ?? {} : {};
  } catch { return {}; } finally { clearTimeout(timer!); }
}
