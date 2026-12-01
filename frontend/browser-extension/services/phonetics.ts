import type { InjectionKey } from 'vue';
import type { PhoneticTranscriptions } from '~/types';
import { serverLookup } from './server-lookup';
export { validPhonetics as isPhoneticTranscriptions } from '../../../contracts/dictionary-lookup';
export const phoneticsLookupKey: InjectionKey<(word: string, signal?: AbortSignal, preview?: (value: PhoneticTranscriptions) => void) => Promise<PhoneticTranscriptions>> = Symbol('phoneticsLookup');
export class PhoneticsService {
  getPhonetics(word: string, signal?: AbortSignal, preview?: (value: PhoneticTranscriptions) => void) { return serverLookup.phonetics(word, signal, preview); }
}
export const phoneticsService = new PhoneticsService();
