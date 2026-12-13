import type { HistoryRecord, WordEntry } from '~/types';
import { senseChoices, type StudyEntry } from './study';
import { canUseSentence, MAX_SENTENCE, sentencePreview } from './study-sentence';

export interface BackupStudyPreferences {
  pinned?: number;
  senses?: Record<string, string>;
  sentences?: Record<string, string>;
  linked?: string[];
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_STUDY_KEYS = new Set(['pinned', 'senses', 'sentences', 'linked']);
const INDEX_KEY = /^(?:0|[1-9]\d*)$/;
const MAX_SENSE_LENGTH = 2000;
const MAX_LINKED_WORDS = 500;
const MAX_WORD_LENGTH = 500;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function hasForbiddenOwnKey(value: Record<string, unknown>): boolean {
  return Object.getOwnPropertyNames(value).some(key => FORBIDDEN_KEYS.has(key));
}

function defineSafeProp<T>(target: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}

export function serializeStudyForBackup(
  entry: StudyEntry,
  entriesById: ReadonlyMap<string, StudyEntry>,
): BackupStudyPreferences | undefined {
  const prefs = entry.preferences;
  if (!prefs) return undefined;

  const eventIndex = new Map<string, number>();
  for (let i = 0; i < entry.events.length && i < entry.value.history.length; i++) {
    eventIndex.set(entry.events[i], i);
  }

  let pinned: number | undefined;
  if (typeof prefs.pinned === 'string') {
    const idx = eventIndex.get(prefs.pinned);
    if (idx !== undefined) pinned = idx;
  }

  const senses: Record<string, string> = {};
  let hasSenses = false;
  if (prefs.senses && typeof prefs.senses === 'object') {
    for (const eventId of Object.keys(prefs.senses)) {
      if (!Object.hasOwn(prefs.senses, eventId)) continue;
      const idx = eventIndex.get(eventId);
      const meaning = prefs.senses[eventId];
      if (idx !== undefined && typeof meaning === 'string' && meaning.length > 0 && meaning.length <= MAX_SENSE_LENGTH) {
        defineSafeProp(senses, String(idx), meaning);
        hasSenses = true;
      }
    }
  }

  const sentences: Record<string, string> = {};
  let hasSentences = false;
  if (prefs.sentences && typeof prefs.sentences === 'object') {
    for (const eventId of Object.keys(prefs.sentences)) {
      if (!Object.hasOwn(prefs.sentences, eventId)) continue;
      const idx = eventIndex.get(eventId);
      const copy = prefs.sentences[eventId];
      if (idx !== undefined && typeof copy === 'string' && copy.length > 0 && copy.length <= MAX_SENTENCE) {
        defineSafeProp(sentences, String(idx), copy);
        hasSentences = true;
      }
    }
  }

  const selfWord = normalizeWord(entry.value.word);
  const linkedSet = new Set<string>();
  if (Array.isArray(prefs.linked)) {
    for (const otherId of prefs.linked) {
      if (typeof otherId !== 'string') continue;
      const other = entriesById.get(otherId);
      if (!other || other.deleted || other.id === entry.id) continue;
      const targetWord = normalizeWord(other.value.word);
      if (targetWord && targetWord !== selfWord) linkedSet.add(targetWord);
    }
  }
  const linked = [...linkedSet].sort();

  const result: BackupStudyPreferences = {};
  if (pinned !== undefined) result.pinned = pinned;
  if (hasSenses) result.senses = senses;
  if (hasSentences) result.sentences = sentences;
  if (linked.length) result.linked = linked;

  return Object.keys(result).length ? result : undefined;
}

export function parseBackupStudy(
  raw: unknown,
  word: string,
  history: HistoryRecord[],
  entryIndex: number,
): BackupStudyPreferences | undefined {
  if (raw === undefined) return undefined;
  const error = () => new Error(`Invalid data format: invalid study preferences at index ${entryIndex}`);
  if (!isPlainObject(raw) || hasForbiddenOwnKey(raw)) throw error();

  const keys = Object.getOwnPropertyNames(raw);
  if (keys.some(key => !ALLOWED_STUDY_KEYS.has(key))) throw error();

  const normalizedWord = normalizeWord(word);

  let senses: Record<string, string> | undefined;
  if (raw.senses !== undefined) {
    if (!isPlainObject(raw.senses) || hasForbiddenOwnKey(raw.senses)) throw error();
    const map: Record<string, string> = {};
    let count = 0;
    for (const key of Object.getOwnPropertyNames(raw.senses)) {
      if (!INDEX_KEY.test(key)) throw error();
      const idx = Number(key);
      if (!Number.isSafeInteger(idx) || idx < 0 || idx >= history.length) throw error();
      const value = raw.senses[key];
      if (typeof value !== 'string' || !value || value.length > MAX_SENSE_LENGTH) throw error();
      if (!senseChoices(history[idx].definition).includes(value)) throw error();
      defineSafeProp(map, key, value);
      count++;
    }
    if (count > 0) senses = map;
  }

  let sentences: Record<string, string> | undefined;
  if (raw.sentences !== undefined) {
    if (!isPlainObject(raw.sentences) || hasForbiddenOwnKey(raw.sentences)) throw error();
    const map: Record<string, string> = {};
    let count = 0;
    for (const key of Object.getOwnPropertyNames(raw.sentences)) {
      if (!INDEX_KEY.test(key)) throw error();
      const idx = Number(key);
      if (!Number.isSafeInteger(idx) || idx < 0 || idx >= history.length) throw error();
      const value = raw.sentences[key];
      if (typeof value !== 'string' || value.length > MAX_SENTENCE) throw error();
      const preview = sentencePreview(value, normalizedWord);
      if (!preview.sentence) throw error();
      defineSafeProp(map, key, preview.sentence);
      count++;
    }
    if (count > 0) sentences = map;
  }

  let pinned: number | undefined;
  if (raw.pinned !== undefined) {
    if (typeof raw.pinned !== 'number' || !Number.isSafeInteger(raw.pinned) || raw.pinned < 0 || raw.pinned >= history.length) throw error();
    const key = String(raw.pinned);
    const hasEdited = sentences !== undefined && Object.hasOwn(sentences, key);
    if (!hasEdited && !canUseSentence(history[raw.pinned].context, normalizedWord)) throw error();
    pinned = raw.pinned;
  }

  let linked: string[] | undefined;
  if (raw.linked !== undefined) {
    if (!Array.isArray(raw.linked) || raw.linked.length > MAX_LINKED_WORDS) throw error();
    const set = new Set<string>();
    for (const item of raw.linked) {
      if (typeof item !== 'string') throw error();
      const target = normalizeWord(item);
      if (!target || target.length > MAX_WORD_LENGTH) throw error();
      if (target !== normalizedWord) set.add(target);
    }
    if (set.size > 0) linked = [...set];
  }

  const result: BackupStudyPreferences = {};
  if (pinned !== undefined) result.pinned = pinned;
  if (senses) result.senses = senses;
  if (sentences) result.sentences = sentences;
  if (linked) result.linked = linked;
  return Object.keys(result).length ? result : undefined;
}

export function stripBackupStudy(entry: WordEntry): WordEntry {
  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(entry)) {
    if (key === 'study' || FORBIDDEN_KEYS.has(key)) continue;
    defineSafeProp(clean, key, (entry as unknown as Record<string, unknown>)[key]);
  }
  return clean as unknown as WordEntry;
}

export function applyImportedStudy(
  entry: StudyEntry,
  importedEventIds: string[],
  study: BackupStudyPreferences | undefined,
): void {
  if (!study) return;
  const hasPerEvent = study.pinned !== undefined || study.senses !== undefined || study.sentences !== undefined;
  if (!hasPerEvent) return;

  const prefs = entry.preferences ??= { linked: [], senses: {} };
  if (study.senses) {
    const nextSenses: Record<string, string> = {};
    for (const key of Object.keys(prefs.senses)) {
      if (Object.hasOwn(prefs.senses, key)) defineSafeProp(nextSenses, key, prefs.senses[key]);
    }
    for (const key of Object.keys(study.senses)) {
      if (!Object.hasOwn(study.senses, key)) continue;
      const eventId = importedEventIds[Number(key)];
      if (eventId) defineSafeProp(nextSenses, eventId, study.senses[key]);
    }
    prefs.senses = nextSenses;
  }

  if (study.sentences) {
    const nextSentences: Record<string, string> = {};
    if (prefs.sentences) {
      for (const key of Object.keys(prefs.sentences)) {
        if (Object.hasOwn(prefs.sentences, key)) defineSafeProp(nextSentences, key, prefs.sentences[key]);
      }
    }
    for (const key of Object.keys(study.sentences)) {
      if (!Object.hasOwn(study.sentences, key)) continue;
      const eventId = importedEventIds[Number(key)];
      if (eventId) defineSafeProp(nextSentences, eventId, study.sentences[key]);
    }
    prefs.sentences = nextSentences;
  }

  if (study.pinned !== undefined && prefs.pinned === undefined) {
    const eventId = importedEventIds[study.pinned];
    if (eventId) prefs.pinned = eventId;
  }
}

export function applyImportedLinks(
  entries: StudyEntry[],
  pendingLinks: Array<{ entry: StudyEntry; linkedWords: string[] }>,
): void {
  if (!pendingLinks.length) return;
  const byWord = new Map<string, StudyEntry[]>();
  for (const entry of entries) {
    if (entry.deleted) continue;
    const key = normalizeWord(entry.value.word);
    const list = byWord.get(key);
    if (list) list.push(entry);
    else byWord.set(key, [entry]);
  }
  for (const { entry, linkedWords } of pendingLinks) {
    if (entry.deleted) continue;
    for (const targetWord of linkedWords) {
      const matches = byWord.get(targetWord);
      if (!matches || matches.length !== 1) continue;
      const other = matches[0];
      if (other === entry || other.deleted) continue;
      for (const [source, target] of [[entry, other], [other, entry]] as const) {
        const prefs = source.preferences ??= { linked: [], senses: {} };
        const links = new Set(prefs.linked);
        links.add(target.id);
        prefs.linked = [...links];
      }
    }
  }
}
