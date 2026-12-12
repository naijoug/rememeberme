import type { WordEntry } from '~/types';
import { MAX_PRACTICE_WORDS } from './practice-engine';
import { canPracticeWord } from './practice-source';
import { siteHostname } from './site-settings';

export type PracticeCandidate = WordEntry & { id: string };

/** Each entry belongs to a given group at most once, even across repeated saves. */
export function practiceGroups(words: WordEntry[], now = new Date()) {
  const all: PracticeCandidate[] = [], today: PracticeCandidate[] = [];
  const sites = new Map<string, PracticeCandidate[]>();
  const seen = new Set<string>();
  const start = new Date(now).setHours(0, 0, 0, 0);
  const end = new Date(start).setDate(now.getDate() + 1);
  for (const entry of words) {
    if (!entry.id || seen.has(entry.id) || !canPracticeWord(entry.word)) continue;
    seen.add(entry.id);
    const candidate = entry as PracticeCandidate;
    all.push(candidate);
    if (entry.history.some(h => h.timestamp >= start && h.timestamp < end)) today.push(candidate);
    const hosts = new Set(entry.history.map(h => h.url && siteHostname(h.url)));
    for (const host of hosts) {
      if (!host) continue;
      if (!sites.has(host)) sites.set(host, []);
      sites.get(host)!.push(candidate);
    }
  }
  return { all, today, sites };
}

export function samplePractice<T>(words: T[], random = Math.random): T[] {
  const pool = words.slice(), count = Math.min(pool.length, MAX_PRACTICE_WORDS);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
