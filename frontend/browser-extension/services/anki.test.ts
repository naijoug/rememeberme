import { expect, it } from 'vitest';
import type { HistoryRecord, WordEntry } from '~/types';
import { ankiFields, ankiFile } from './anki';

function record(context: string, url: string, meaning: string): HistoryRecord {
  return { context, url, timestamp: 1, definition: { word: 'charge', phonetics: [],
    meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: meaning }] }] } };
}

const fee = record('They charge a fee.', 'https://fee.test/private', '收费');
const target = record('Charge the "battery".', 'https://power.test/manual', '充电');
const history = [target, ...Array.from({ length: 21 }, () => fee)];
const word: WordEntry = {
  id: 'one', word: 'charge', history, createdAt: 1, updatedAt: 2, count: 0,
  study: { scope: 'device', events: history.map((_, i) => 'e' + i), pinned: 'e1',
    senses: { e0: '给电池充电' }, linked: [] },
};
const hit = new Map([['one', { index: 0 }]]);
const both = { sentence: true, source: true };

it('keeps matched sense, sentence and URL together even beyond the review window and despite a pin', () => {
  expect(ankiFields(word, both)).toEqual(['charge', '收费\nThey charge a fee.\nhttps://fee.test/private']);
  expect(ankiFields(word, both, hit)).toEqual(['charge', '给电池充电\nCharge the "battery".\nhttps://power.test/manual']);
  expect(ankiFields(word, { sentence: false, source: false }, hit)).toEqual(['charge', '给电池充电']);
  expect(ankiFields(word, { sentence: true, source: false }, hit)[1]).not.toContain('https');
  expect(ankiFields(word, { sentence: false, source: true }, hit)[1]).not.toContain('battery');
  const file = ankiFile([word], both, hit);
  expect(file).toContain('"charge"\t"给电池充电\nCharge the ""battery"".\nhttps://power.test/manual"');
  expect(file).not.toMatch(/fee|收费/);
});

it('never fills a missing or unsafe field from another record', () => {
  const entry = { ...word, study: undefined, history: [record('', 'https://power.test/', ''), fee] };
  expect(ankiFields(entry, both, hit)).toEqual(['charge', 'https://power.test/']);
  entry.history[0] = record('Charge here.', 'javascript:alert(1)', '充电');
  expect(ankiFields(entry, both, hit)).toEqual(['charge', '充电\nCharge here.']);
  expect(ankiFields(entry, both, new Map([['one', { index: 10 }]]))).toEqual(['charge', '']);
});
