import type { WordEntry } from '~/types';
import type { PracticeEntryVersion, PracticeWord } from '~/types/practice';
import { isDefinition, isRememberMeTranslation } from './definition-utils';
import { isEnglishWord } from './word-utils';

export function practiceEntryVersion(entry: WordEntry): PracticeEntryVersion {
  return [entry.createdAt, entry.updatedAt, entry.history.length];
}

export function canPracticeWord(word: string) {
  return word.length <= 500 && isEnglishWord(word);
}

/** Structural view of the existing partition, not a second vocabulary schema. */
export interface PracticeVocabulary {
  schema: 2; displayName?: string; epoch?: string; snapshot: boolean; failure?: string;
  entries: Array<{ id: string; deleted: boolean; value: WordEntry; base?: { deleted: boolean; definition: unknown };
    events?: string[]; preferences?: { senses: Record<string, string> } }>;
  outbox: Array<{ error?: string; operation: { entryId: string; kind: string; payload: Record<string, unknown> } }>;
}
export function practiceBlock(owner: string, state: PracticeVocabulary): string | null {
  if (state.failure === 'SYNC_EPOCH_CHANGED') return 'Your account was restored. Resolve recovery in Settings before practicing.';
  if (owner !== 'anonymous' && (!state.epoch || state.snapshot)) return 'Your account vocabulary is still downloading. Return after its first download completes.';
  return null;
}
// Literal whole-term matching also protects apostrophes, hyphens and Unicode neighbours.
export function wholeTermPattern(term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp("(?<![\\p{L}\\p{N}'’_-])(" + escaped + ")(?![\\p{L}\\p{N}'’_-])", 'giu');
}

export function hidePracticeAnswers(text: string, answers: string[]): string {
  for (const answer of [...new Set(answers.filter(Boolean))].sort((a, b) => b.length - a.length)) {
    text = text.replace(wholeTermPattern(answer), '____');
  }
  return text;
}
export function practiceWords(state: PracticeVocabulary, encounters?: Map<string, string>): { words: PracticeWord[]; excluded: number } {
  const words: PracticeWord[] = [];
  let excluded = 0;
  for (const entry of state.entries) {
    if (entry.deleted) continue;
    if (entry.base?.deleted || !canPracticeWord(entry.value.word)
      || state.outbox.some(p => p.operation.entryId === entry.id && p.error)) { excluded++; continue; }
    const pending = state.outbox.filter(p => p.operation.entryId === entry.id && ['create', 'seed', 'edit', 'legacyMerge'].includes(p.operation.kind)).at(-1);
    const encounterId = encounters?.get(entry.id);
    const record = encounterId ? entry.value.history[entry.events?.indexOf(encounterId) ?? -1] : undefined;
    if (encounterId && !record) { excluded++; continue; }
    const definition = record ? record.definition
      : pending?.operation.payload.definition ?? entry.base?.definition ?? entry.value.history.at(-1)?.definition;
    const word = entry.value.word;
    let prompt = '', source = encounterId ? 'article' : '', meaning = '';
    if (isDefinition(definition)) {
      const translation = definition.translation;
      const meanings = translation ? [translation.text.trim()]
        : definition.meanings.flatMap(m => m.definitions.map(d => d.definition.trim())).filter(Boolean);
      const senses = entry.preferences?.senses;
      const chosen = encounterId && senses && Object.hasOwn(senses, encounterId) ? senses[encounterId] : undefined;
      meaning = (chosen || meanings[0] || '').slice(0, 2000);
      const raw = encounterId ? meaning : meanings.join('; ').slice(0, 2000);
      prompt = hidePracticeAnswers(raw, [word, definition.word]);
      if (!/[\p{L}\p{N}]/u.test(prompt)) prompt = '';
      if (!encounterId) {
        // Legacy imports retain optional fields verbatim; only project known labels.
        const englishSource = ['wordnet', 'dictionary-api', 'rememberme-dict'].includes(definition.source ?? '') ? definition.source! : 'saved';
        source = translation ? isRememberMeTranslation(translation) ? 'rememberme-dict' : translation.source : englishSource;
      }
    }
    words.push({ id: entry.id, word, prompt, meaning, source, ...(encounterId ? { encounterId } : {}),
      fingerprint: JSON.stringify([word, prompt, source]) });
  }
  return { words, excluded };
}
