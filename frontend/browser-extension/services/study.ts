import type { Definition, WordEntry, StudyDetails } from '~/types';
import { wordFormCandidates } from './word-forms';
import { canUseSentence, MAX_SENTENCE, sentencePreview, studySentence } from './study-sentence';
import { id, object } from '../../../contracts/api-v1';

export type StudyEdit =
  | { kind: 'sentence'; event: string; previous: string | null; sentence: string | null }
  | { kind: 'pin'; event: string; enabled: boolean }
  | { kind: 'sense'; event: string; meaning: string }
  | { kind: 'link'; other: string; enabled: boolean };

export interface StudyCommand {
  type: 'STUDY_EDIT';
  scope: string;
  entryId: string;
  edit: StudyEdit;
}

export interface StudyEntry {
  id: string;
  events: string[];
  value: WordEntry;
  deleted: boolean;
  preferences?: Pick<StudyDetails, 'linked' | 'senses' | 'pinned' | 'sentences'>;
}

export function parseStudyCommand(message: unknown, url: string | undefined, frame: number | undefined, popup: string): StudyCommand | undefined {
  if (!object(message) || message.type !== 'STUDY_EDIT') return;
  if (url?.split(/[?#]/)[0] !== popup || (frame ?? 0) !== 0) throw new Error('Open the vocabulary popup.');
  const edit = message.edit;
  if (id(message.scope) && id(message.entryId) && object(edit)) {
    if ((edit.kind === 'sentence' && id(edit.event) && [edit.previous, edit.sentence].every(value =>
      value === null || (typeof value === 'string' && value.length <= MAX_SENTENCE)))
      || (edit.kind === 'pin' && id(edit.event) && typeof edit.enabled === 'boolean')
      || (edit.kind === 'sense' && id(edit.event) && typeof edit.meaning === 'string' && edit.meaning.length <= 2000)
      || (edit.kind === 'link' && id(edit.other) && typeof edit.enabled === 'boolean')) return message as unknown as StudyCommand;
  }
  throw new Error('Invalid study choice.');
}

export function senseChoices(definition: Definition): string[] {
  const values = [definition.translation?.text ?? ''];
  for (const meaning of definition.meanings) {
    for (const item of meaning.definitions) values.push(item.definition);
  }
  return [...new Set(values.map(text => text.trim().slice(0, 2000)).filter(Boolean))];
}

const irregular = new Map(Object.entries({
  ran: 'run', went: 'go', gone: 'go', wrote: 'write', written: 'write', ate: 'eat', eaten: 'eat',
  saw: 'see', seen: 'see', took: 'take', taken: 'take', made: 'make', brought: 'bring', bought: 'buy',
}));

function roots(entry: WordEntry) {
  const word = entry.word.toLowerCase();
  const forms = new Set([word]);
  for (const candidate of wordFormCandidates(word)) forms.add(candidate.word);
  const base = entry.currentDefinition?.word || entry.history.at(-1)?.definition.word;
  if (base) forms.add(base.toLowerCase());
  const simple = irregular.get(word);
  if (simple) forms.add(simple);
  const doubled = /^([a-z]{2,})([bcdfghjklmnpqrstvwxyz])\2(?:ing|ed)$/.exec(word);
  if (doubled) forms.add(doubled[1] + doubled[2]);
  return forms;
}

export function relatedForms(entry: WordEntry, words: WordEntry[]) {
  const candidates = roots(entry);
  return words.filter(other => {
    if (!other.id || other.id === entry.id || other.word === entry.word) return false;
    if (entry.study?.linked.includes(other.id)) return true;
    for (const root of roots(other)) if (candidates.has(root)) return true;
    return false;
  });
}

export function editStudy(entries: StudyEntry[], command: StudyCommand) {
  const { entryId, edit } = command;
  const entry = entries.find(e => e.id === entryId && !e.deleted);
  if (!entry) throw new Error('This word is unavailable.');
  const prefs = entry.preferences ??= { linked: [], senses: {} };
  if (edit.kind === 'link') {
    const other = entries.find(e => e.id === edit.other && !e.deleted);
    if (!other || other === entry) throw new Error('This word is unavailable.');
    for (const [source, target] of [[entry, other], [other, entry]]) {
      const settings = source.preferences ??= { linked: [], senses: {} };
      const links = new Set(settings.linked);
      if (edit.enabled) links.add(target.id);
      else links.delete(target.id);
      settings.linked = [...links];
    }
    return;
  }
  const record = entry.value.history[entry.events.indexOf(edit.event)];
  if (!record) throw new Error('This record is unavailable.');
  if (edit.kind === 'sentence') {
    const previous = studySentence(prefs.sentences, edit.event);
    if (previous !== edit.previous) throw new Error('例句已在其他窗口更新，请重新打开编辑器。');
    if (edit.sentence === null || edit.sentence.trim() === record.context.trim()) {
      if (prefs.sentences) delete prefs.sentences[edit.event];
      if (prefs.pinned === edit.event && !canUseSentence(record.context, entry.value.word)) delete prefs.pinned;
    } else {
      const preview = sentencePreview(edit.sentence, entry.value.word);
      if (!preview.sentence) throw new Error(preview.error);
      prefs.sentences = { ...prefs.sentences, [edit.event]: preview.sentence };
    }
    return;
  }
  if (edit.kind === 'pin') {
    if (!edit.enabled && prefs.pinned === edit.event) delete prefs.pinned;
    if (edit.enabled && (studySentence(prefs.sentences, edit.event) || canUseSentence(record.context, entry.value.word))) prefs.pinned = edit.event;
    return;
  }
  if (!edit.meaning) delete prefs.senses[edit.event];
  else {
    if (!senseChoices(record.definition).includes(edit.meaning)) throw new Error('This meaning is unavailable.');
    prefs.senses = { ...prefs.senses, [edit.event]: edit.meaning };
  }
}
