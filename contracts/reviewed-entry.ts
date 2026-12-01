import type { Definition } from './dictionary-types';
interface Entry {
  word: string; contentHash: string; reviewStatus: string;
  senses: { id: string; partOfSpeech: string; en: string; zh: string; example: { en: string; zh: string }; collocations: string[] }[];
}
const parts: Record<string, string> = { noun: 'n.', verb: 'v.', adjective: 'adj.', adverb: 'adv.', pronoun: 'pron.',
  determiner: 'det.', preposition: 'prep.', conjunction: 'conj.', interjection: 'int.', auxiliary: 'aux.', numeral: 'num.', particle: 'part.' };
const plain = (value: unknown, limit: number): value is string => typeof value === 'string' && !!value.trim()
  && value.length <= limit && !/[<>\u0000-\u001f]/u.test(value);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function validReviewedEntry(value: unknown, word: string): value is Entry {
  if (!object(value) || value.word !== word || value.reviewStatus !== 'approved' || !/^[a-f0-9]{64}$/.test(String(value.contentHash))
    || !Array.isArray(value.senses) || !value.senses.length || value.senses.length > 4) return false;
  return value.senses.every(s => object(s) && plain(s.id, 120) && typeof s.partOfSpeech === 'string' && Object.hasOwn(parts, s.partOfSpeech)
    && plain(s.en, 320) && plain(s.zh, 160) && object(s.example) && plain(s.example.en, 320) && plain(s.example.zh, 240)
    && Array.isArray(s.collocations) && s.collocations.length <= 3 && s.collocations.every(c => plain(c, 100)));
}


export function reviewedDefinition(entry: unknown, word: string, version: string): Definition {
  if (!validReviewedEntry(entry, word)) throw new Error('Invalid reviewed entry');
    const groups = new Map<string, Definition['meanings'][number]>();
    for (const sense of entry.senses) {
      const meaning = groups.get(sense.partOfSpeech) ?? { partOfSpeech: sense.partOfSpeech, definitions: [] };
      meaning.definitions.push({ definition: sense.en, glossZh: sense.zh, example: sense.example.en,
        exampleTranslation: sense.example.zh, collocations: [...sense.collocations] });
      groups.set(sense.partOfSpeech, meaning);
    }
    return { word, source: 'rememberme-dict', phonetics: [], meanings: [...groups.values()], translation: {
      text: entry.senses.map(s => `${parts[s.partOfSpeech]} ${s.zh}`).join('；'), target: 'zh-CN', source: 'magpie',
      dictionary: { id: 'rememberme-dict', version: version, entryHash: entry.contentHash, review: 'ai-assisted-v1' },
    } };
}
