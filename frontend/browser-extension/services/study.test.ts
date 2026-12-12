import { expect, it } from 'vitest';
import { ankiFile } from './anki';
import { reviewQueue } from './review-queue';
import { editStudy, parseStudyCommand, relatedForms, type StudyEntry, type StudyEdit } from './study';

const popup = 'chrome-extension://fixture/popup.html';
function makeEntry(word: string): StudyEntry {
  const definition = { word, phonetics: [], meanings: [{ partOfSpeech: 'verb',
    definitions: [{ definition: 'ask for payment' }, { definition: 'supply power' }] }] };
  const history = ['Please charge the "battery".', 'They charge a fee.'].map((context, timestamp) =>
    ({ context, timestamp, definition, url: 'https://example.test/story' }));
  return { id: word, value: { word, history, count: 0, createdAt: 0, updatedAt: 1 },
    events: ['power', 'fee'], deleted: false };
}
const command = (edit: StudyEdit) => ({ type: 'STUDY_EDIT' as const, entryId: 'charge', scope: 'local', edit });

it('restricts study changes to the top-level popup and available records and meanings', () => {
  const entry = makeEntry('charge');
  const pick = command({ kind: 'sense', event: 'power', meaning: 'not in snapshot' });
  expect(parseStudyCommand(pick, popup + '#review', 0, popup)).toEqual(pick);
  expect(() => parseStudyCommand(pick, popup, 1, popup)).toThrow('popup');
  expect(() => parseStudyCommand(pick, 'https://example.test/', 0, popup)).toThrow('popup');
  expect(() => editStudy([entry], pick)).toThrow('meaning');
  expect(() => editStudy([entry], command({ kind: 'pin', event: 'missing', enabled: true }))).toThrow('record');
});

it('uses the chosen example and sense in review and Anki without changing saved history', () => {
  const entry = makeEntry('charge');
  const original = structuredClone(entry.value);
  const card = () => reviewQueue([entry], 'local', 1, { day: '2026-12-12', ids: [] }, new Set(), false).card;
  expect(card()?.examples[0].sentence).toBe('They charge a fee.');
  editStudy([entry], command({ kind: 'pin', event: 'power', enabled: true }));
  editStudy([entry], command({ kind: 'sense', event: 'power', meaning: 'supply power' }));
  expect(card()?.examples[0]).toMatchObject({ meaning: 'supply power', chosenMeaning: true, masked: 'Please ____ the "battery".' });
  const word = { ...entry.value, study: { ...entry.preferences!, scope: 'local', events: entry.events } };
  const basic = ankiFile([word], { sentence: false, source: false });
  expect(basic).toContain('"charge"\t"supply power"');
  expect(basic).not.toMatch(/battery|example\.test/);
  const expanded = ankiFile([word], { sentence: true, source: true });
  expect(expanded).toContain('#html:false');
  expect(expanded).toContain('Please charge the ""battery"".\nhttps://example.test/story');
  editStudy([entry], command({ kind: 'sense', event: 'power', meaning: '' }));
  editStudy([entry], command({ kind: 'pin', event: 'power', enabled: false }));
  expect(card()?.examples[0].sentence).toBe('They charge a fee.');
  expect(entry.value).toEqual(original);
});

it('links saved forms in both directions only after confirmation and supports unlinking', () => {
  const pair = [makeEntry('charge'), makeEntry('charged')];
  const words = pair.map(entry => ({ ...entry.value, id: entry.id }));
  expect(relatedForms(words[0], words)).toEqual([words[1]]);
  expect(pair[0].preferences).toBeUndefined();
  for (const enabled of [true, false]) {
    editStudy(pair, command({ kind: 'link', other: 'charged', enabled }));
    expect(pair.map(entry => entry.preferences?.linked)).toEqual(enabled ? [['charged'], ['charge']] : [[], []]);
  }
});
