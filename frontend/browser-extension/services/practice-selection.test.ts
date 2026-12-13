import { expect, it } from 'vitest';
import type { WordEntry } from '~/types';
import { pagePracticeWords, practiceGroups, practicePageKey, samplePractice } from './practice-selection';
import { videoLink } from './video-cues';

const now = new Date(2026, 11, 31, 15);
const midnight = new Date(2026, 11, 31).getTime();
const nextDay = new Date(2027, 0, 1).getTime();
function word(id: string, ...records: [number, string][]): WordEntry {
  return { id, word: 'apple', count: 0, createdAt: 1, updatedAt: now.getTime(),
    history: records.map(([timestamp, url]) => ({ timestamp, url, context: '', definition: { word: 'apple', phonetics: [], meanings: [] } })) };
}

it('uses local history days after a count reset, ignoring review time, repeated saves and missing IDs', () => {
  const first = word('one', [midnight, ''], [nextDay - 1, ''], [1, '']);
  const old = word('old', [midnight - 1, '']);
  const last = word('last', [nextDay - 1, '']);
  const future = word('future', [nextDay, '']);
  const result = practiceGroups([old, first, first, last, future, word(''), { ...first, id: 'bad', word: 'not valid' }], now);
  expect(result.all).toEqual([old, first, last, future]);
  expect(result.today).toEqual([first, last]);
});

it('groups each ID once per normalized HTTP(S) host and keeps subdomains separate', () => {
  const one = word('one', [1, 'https://Example.test.:8000/path'], [2, 'http://example.test/other'],
    [3, 'javascript:alert(1)'], [4, 'https://sub.example.test'], [5, 'invalid']);
  const two = word('two', [1, 'https://example.test'], [2, 'file://private/file']);
  expect(practiceGroups([one, two]).sites).toEqual(new Map([['example.test', [one, two]], ['sub.example.test', [one]]]));
});

it('randomly draws up to ten distinct entries without changing the displayed order', () => {
  const ids = Array.from({ length: 19 }, (_, i) => i);
  const chosen = samplePractice(ids, () => 0.99);
  expect(new Set(chosen).size).toBe(10);
  expect(chosen).toContain(18);
  expect(ids[0]).toBe(0);
  expect(samplePractice([])).toEqual([]);
});

it('selects one article across the full history and counts each eligible entry once', () => {
  const url = 'https://books.test/read?chapter=7';
  const other = 'https://books.test/read?chapter=8';
  const first = word('one', [1, url], [2, url], [3, other]);
  const second = word('two', [1, 'https://BOOKS.test:443/read?chapter=7']);
  const entries = [word('old', [3, other]), first, second, first, word('', [1, url]),
    { ...first, id: 'phrase', word: 'two words' }];
  const original = structuredClone(entries);
  expect(pagePracticeWords(entries, url)).toEqual([first, second]);
  expect(entries).toEqual(original);
  expect(practiceGroups(entries).sites.get('books.test')).toHaveLength(3);
});

it('keeps schemes, ports, paths, queries and fragment routes distinct', () => {
  const page = 'https://books.test/read?id=1#/chapter/1';
  for (const other of ['http://books.test/read?id=1#/chapter/1', 'https://books.test:8888/read?id=1#/chapter/1',
    'https://books.test/Read?id=1#/chapter/1', 'https://books.test/read?id=2#/chapter/1',
    'https://books.test/read?id=1#/chapter/2', 'https://books.test/read?id=1##/chapter/1',
    'https://books.test/read?id=1#/chapter/1&t=25']) {
    expect(practicePageKey(other)).not.toEqual(practicePageKey(page));
  }
});

it('groups timestamped captions with their original page without losing a route or query', () => {
  for (const url of ['https://video.test/', 'https://video.test/watch?v=123#/clip']) {
    const cue = { video: 0, seconds: 1.25, sentence: 'Some captions.' };
    const link = videoLink(url, cue);
    const later = videoLink(url, { ...cue, seconds: 53 });
    expect(practicePageKey(link)).toBe(url);
    expect(practicePageKey(later)).toBe(url);
    expect(pagePracticeWords([word('one', [1, link]), word('two', [2, url])], later)).toHaveLength(2);
  }
});

it.each(['', 'relative', 'file:///tmp/document', 'javascript:alert(1)', 'data:text/html,text',
  'https://user@books.test/read', 'https://:example@books.test/'])('never groups unusable addresses (%s)', url => {
  expect(practicePageKey(url)).toBeUndefined();
  expect(pagePracticeWords([word('one', [1, url])], url)).toEqual([]);
});
