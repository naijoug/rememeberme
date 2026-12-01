import type { Definition, Translation, PhoneticTranscriptions } from './dictionary-types';
export const ENTRY_PATH = '/api/v1/public/lookup/entry';
export const CATALOG_PATH = '/api/v1/public/lookup/catalog';
export const ENTRY_TIMEOUT_MS = 3000;
export const DEFINITION_SERVICE_MS = 12_000;
export const DEFINITION_UI_MS = 13_000;
export const TRANSLATION_TOTAL_SERVICE_MS = 24_000;
export const TRANSLATION_TOTAL_UI_MS = 25_000;
export const PHONETICS_UI_MS = 4000;
export const CATALOG_MAX_BYTES = 1024 * 1024;
export const CATEGORY_LABELS = { ket: 'KET', cet4: '四级', cet6: '六级', tem8: '专八', toefl: '托福', ielts: '雅思' } as const;
export type Category = keyof typeof CATEGORY_LABELS;
export const CATEGORY_KEYS = Object.keys(CATEGORY_LABELS) as Category[];
export type Field<T> = { status: 'found'; data: T } | { status: 'not_found' | 'unavailable' };
export interface EntryReply {
  schemaVersion: 1; word: string; bundleVersion: string;
  definition: Field<Definition>; translation: Field<Translation>;
  phonetics: Field<PhoneticTranscriptions>; categories: Field<Category[]>;
}
export interface CategorySummary { category: Category; label: string; target: number; covered: number; excluded: number; sourceUrl: string }
export interface Catalog {
  schemaVersion: 1; bundleVersion: string;
  versions: { rememberme: string; wordnet: string; ipa: string; categories: string };
  entries: number; categories: CategorySummary[]; membership: Record<string, number>;
}
export const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const lookupWord = (v: unknown): v is string => typeof v === 'string' && v.length <= 80 && /^[a-z](?:[a-z'-]*[a-z])?$/.test(v);
const text = (v: unknown, n: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= n;
export const bundleVersion = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{24,64}$/.test(v);
export function validTranslation(v: unknown): v is Translation {
  if (!record(v) || !text(v.text, 2000) || v.target !== 'zh-CN' || !['magpie', 'hermes', 'mymemory'].includes(String(v.source))) return false;
  if (v.dictionary === undefined) return true;
  const d = v.dictionary;
  return record(d) && d.id === 'rememberme-dict' && d.review === 'ai-assisted-v1'
    && typeof d.version === 'string' && /^[a-f0-9]{24}$/.test(d.version)
    && typeof d.entryHash === 'string' && /^[a-f0-9]{64}$/.test(d.entryHash);
}
export function validDefinition(v: unknown): v is Definition {
  return record(v) && lookupWord(v.word) && ['rememberme-dict', 'wordnet', 'dictionary-api'].includes(String(v.source))
    && (v.translation === undefined || validTranslation(v.translation))
    && Array.isArray(v.phonetics) && v.phonetics.length <= 50 && v.phonetics.every(p => record(p)
      && (p.text === undefined || text(p.text, 2000)) && (p.audio === undefined || typeof p.audio === 'string' && p.audio.length <= 2048))
    && Array.isArray(v.meanings) && v.meanings.length <= 100 && v.meanings.every(m => record(m) && text(m.partOfSpeech, 80)
      && Array.isArray(m.definitions) && m.definitions.length <= 200 && m.definitions.every(d => record(d) && text(d.definition, 5000)
        && ['example', 'glossZh', 'exampleTranslation'].every(k => d[k] === undefined || text(d[k], 5000))
        && ['collocations', 'synonyms', 'antonyms'].every(k => d[k] === undefined || Array.isArray(d[k]) && d[k].length <= 100 && d[k].every(x => text(x, 500)))));
}
export function validPhonetics(v: unknown): v is PhoneticTranscriptions {
  return record(v) && Object.keys(v).every(k => k === 'us' || k === 'uk')
    && ['us', 'uk'].every(k => v[k] === undefined || text(v[k], 2000));
}
export function validField<T>(v: unknown, validate: (v: unknown) => v is T): v is Field<T> {
  return record(v) && (v.status === 'found' ? Object.keys(v).length === 2 && validate(v.data)
    : ['not_found', 'unavailable'].includes(String(v.status)) && Object.keys(v).length === 1);
}
export const validCategories = (v: unknown): v is Category[] => Array.isArray(v) && v.length <= 6
  && new Set(v).size === v.length && v.every(c => CATEGORY_KEYS.includes(c));
export function validEntryReply(v: unknown): v is EntryReply {
  return record(v) && v.schemaVersion === 1 && lookupWord(v.word) && bundleVersion(v.bundleVersion)
    && validField(v.definition, validDefinition) && validField(v.translation, validTranslation)
    && validField(v.phonetics, validPhonetics) && validField(v.categories, validCategories);
}
export function validCatalog(v: unknown): v is Catalog {
  if (!record(v) || v.schemaVersion !== 1 || !bundleVersion(v.bundleVersion) || !record(v.versions)
    || !['rememberme', 'wordnet', 'ipa', 'categories'].every(k => text((v.versions as Record<string, unknown>)[k], 100))
    || !Number.isSafeInteger(v.entries) || Number(v.entries) < 1 || Number(v.entries) > 100000
    || !record(v.membership) || Object.keys(v.membership).length > Number(v.entries)
    || !Object.entries(v.membership).every(([w, mask]) => lookupWord(w) && Number.isInteger(mask) && Number(mask) > 0 && Number(mask) < 64)
    || !Array.isArray(v.categories) || v.categories.length !== 6) return false;
  const seen = new Set<string>();
  for (const c of v.categories) {
    if (!record(c) || !CATEGORY_KEYS.includes(c.category as Category) || seen.has(String(c.category))
      || c.label !== CATEGORY_LABELS[c.category as Category]
      || !['target', 'covered', 'excluded'].every(k => Number.isSafeInteger(c[k]) && Number(c[k]) >= 0 && Number(c[k]) <= 100000)
      || Number(c.covered) > Number(c.target) || typeof c.sourceUrl !== 'string' || c.sourceUrl.length > 2048) return false;
    try { const u = new URL(c.sourceUrl); if (u.protocol !== 'https:' || u.username || u.password) return false; } catch { return false; }
    const bit = 1 << CATEGORY_KEYS.indexOf(c.category as Category);
    if (Object.values(v.membership).filter(mask => (Number(mask) & bit) !== 0).length !== c.covered) return false;
    seen.add(String(c.category));
  }
  return true;
}
export const found = <T>(data: T): Field<T> => ({ status: 'found', data });
export const missing = (): { status: 'not_found' } => ({ status: 'not_found' });
export const unavailable = (): { status: 'unavailable' } => ({ status: 'unavailable' });
