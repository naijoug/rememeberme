import { DEFINITION_UI_MS, TRANSLATION_TOTAL_UI_MS, PHONETICS_UI_MS } from '../../../contracts/dictionary-lookup';
import { portLookup } from './lookup-port-client';
import type { BackgroundMessage, Definition, PhoneticTranscriptions, Translation } from '~/types';
import { isPhoneticTranscriptions } from './phonetics';
import { TRANSLATION_UI_TIMEOUT_MS } from '../../../contracts/translation-policy';

export const LOOKUP_DEADLINE_MS = DEFINITION_UI_MS;

// A UI deadline also covers a disconnected background with no response.
export function requestDefinition(word: string, signal?: AbortSignal, preview?: (value: Definition) => void): Promise<Definition> {
  return portLookup<Definition>('GET_DEFINITION', { word }, LOOKUP_DEADLINE_MS, signal, preview);
}

export function requestTranslation(word: string, signal?: AbortSignal, onCached?: (translation: Translation) => void): Promise<Translation> {
  return portLookup<Translation>('GET_TRANSLATION', { word }, TRANSLATION_TOTAL_UI_MS, signal, onCached);
}

export async function requestPhonetics(word: string, signal?: AbortSignal, preview?: (value: PhoneticTranscriptions) => void): Promise<PhoneticTranscriptions> {
  const data = await portLookup<unknown>('GET_PHONETICS', { word }, PHONETICS_UI_MS, signal, value => { if (isPhoneticTranscriptions(value)) preview?.(value); });
  if (!isPhoneticTranscriptions(data)) throw new Error('Phonetic data is unavailable.');
  return data;
}

function request<T>(type: BackgroundMessage['type'], word: string, timeout: number, signal?: AbortSignal): Promise<T> {
  return portLookup<T>(type, { word }, timeout, signal);
}
