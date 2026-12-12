import { expect, it } from 'vitest';
import type { WordEntry } from '~/types';
import { practiceGroups, samplePractice } from './practice-selection';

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
