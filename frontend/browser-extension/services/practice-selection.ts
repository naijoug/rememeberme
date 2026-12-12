import type { WordEntry } from '~/types';
import { MAX_PRACTICE_WORDS } from './practice-engine';
import { canPracticeWord } from './practice-source';
import { siteHostname } from './site-settings';
import { withoutReplayMarker } from './video-cues';

export type PracticeCandidate = WordEntry & { id: string };

function* candidates(words: WordEntry[]) {
  const seen = new Set<string>();
  for (const entry of words) {
    if (!entry.id || seen.has(entry.id) || !canPracticeWord(entry.word)) continue;
    seen.add(entry.id);
    yield entry as PracticeCandidate;
  }
}

// Keep query strings and fragment routes distinct. Never send this key to the practice tab.
export function practicePageKey(raw: string): string | undefined {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return;
    if (url.hash) {
      const fragment = withoutReplayMarker(url.hash.slice(1));
      url.hash = fragment ? '#' + fragment : '';
    }
    return url.href;
  } catch { return; }
}

export function pagePracticeWords(words: WordEntry[], raw: string): PracticeCandidate[] {
  const key = practicePageKey(raw);
  if (!key) return [];
  const matches: PracticeCandidate[] = [];
  for (const entry of candidates(words)) {
    if (entry.history.some(record => practicePageKey(record.url) === key)) matches.push(entry);
  }
  return matches;
}

/** Each entry belongs to a given group at most once, even across repeated saves. */
export function practiceGroups(words: WordEntry[], now = new Date()) {
  const all: PracticeCandidate[] = [], today: PracticeCandidate[] = [];
  const sites = new Map<string, PracticeCandidate[]>();
  const start = new Date(now).setHours(0, 0, 0, 0);
  const end = new Date(start).setDate(now.getDate() + 1);
  for (const entry of candidates(words)) {
    all.push(entry);
    if (entry.history.some(h => h.timestamp >= start && h.timestamp < end)) today.push(entry);
    const hosts = new Set(entry.history.map(h => h.url && siteHostname(h.url)));
    for (const host of hosts) {
      if (!host) continue;
      if (!sites.has(host)) sites.set(host, []);
      sites.get(host)!.push(entry);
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
