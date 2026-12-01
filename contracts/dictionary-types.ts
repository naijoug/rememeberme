export interface Definition {
  word: string;
  /** Optional Chinese translation; legacy vocabulary remains compatible. */
  translation?: Translation;
  /** Optional provenance; old vocabulary and backups need no migration. */
  source?: 'wordnet' | 'dictionary-api' | 'rememberme-dict';
  phonetic?: string;
  phonetics: Array<{
    text?: string;
    audio?: string;
  }>;
  meanings: Array<{
    partOfSpeech: string;
    definitions: Array<{
      definition: string;
      example?: string;
      glossZh?: string;
      exampleTranslation?: string;
      collocations?: string[];
      synonyms?: string[];
      antonyms?: string[];
    }>;
  }>;
}

export interface Translation {
  text: string;
  target: 'zh-CN';
  source: 'mymemory' | 'hermes' | 'magpie';
  /** Additive publication provenance; source retains the original inference provider for legacy sync/import. */
  dictionary?: { id: 'rememberme-dict'; version: string; entryHash: string; review: 'ai-assisted-v1' };
}

/** Independent display data from the IPA dictionary; not vocabulary. */
export interface PhoneticTranscriptions { us?: string; uk?: string }

