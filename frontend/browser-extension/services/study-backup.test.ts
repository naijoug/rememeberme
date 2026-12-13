import { describe, expect, it } from 'vitest';
import { applyImportedLinks, applyImportedStudy, parseBackupStudy, serializeStudyForBackup, stripBackupStudy } from './study-backup';
import type { StudyEntry } from './study';

const chargeDef = {
  word: 'charge',
  phonetics: [],
  meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: 'ask for payment' }, { definition: 'supply power' }] }],
};

function makeEntry(id: string, word: string, context = `Please ${word} now.`): StudyEntry {
  return {
    id,
    events: [`ev-${id}-0`],
    deleted: false,
    value: {
      word,
      count: 1,
      createdAt: 10,
      updatedAt: 10,
      history: [{ timestamp: 10, context, url: 'https://example.test', definition: { ...chargeDef, word } }],
    },
  };
}

describe('study-backup', () => {
  it('omits study when an entry has no preferences and serializes all fields cleanly when present', () => {
    const a = makeEntry('id-a', 'charge');
    const b = makeEntry('id-b', 'charged');
    const byId = new Map([[a.id, a], [b.id, b]]);
    expect(serializeStudyForBackup(a, byId)).toBeUndefined();

    a.preferences = {
      pinned: 'ev-id-a-0',
      senses: { 'ev-id-a-0': 'supply power' },
      sentences: { 'ev-id-a-0': 'Charge the battery.' },
      linked: ['id-b', 'missing-id'],
    };
    expect(serializeStudyForBackup(a, byId)).toEqual({
      pinned: 0,
      senses: { '0': 'supply power' },
      sentences: { '0': 'Charge the battery.' },
      linked: ['charged'],
    });
  });

  it('rejects prototype-pollution keys and invalid indices/values strictly', () => {
    const history = makeEntry('id-a', 'charge').value.history;
    expect(parseBackupStudy(undefined, 'charge', history, 0)).toBeUndefined();
    expect(() => parseBackupStudy(JSON.parse('{"__proto__":{"x":1}}'), 'charge', history, 0)).toThrow(/Invalid data format/);
    expect(() => parseBackupStudy(JSON.parse('{"sentences":{"__proto__":"I charge it."}}'), 'charge', history, 0)).toThrow(/Invalid data format/);
    expect(() => parseBackupStudy(JSON.parse('{"senses":{"constructor":"supply power"}}'), 'charge', history, 0)).toThrow(/Invalid data format/);
    expect(() => parseBackupStudy({ pinned: 0 }, 'charge', [{ ...history[0], context: '' }], 0)).toThrow(/Invalid data format/);
    expect(parseBackupStudy({ pinned: 0, sentences: { '0': 'I charge it.' } }, 'charge', [{ ...history[0], context: '' }], 0)).toEqual({
      pinned: 0,
      sentences: { '0': 'I charge it.' },
    });
  });

  it('handles vocabulary words named constructor/prototype safely without prototype collisions', () => {
    const ctor = makeEntry('id-1', 'constructor', 'The constructor builds houses.');
    const proto = makeEntry('id-2', 'prototype', 'The prototype works well.');
    applyImportedLinks([ctor, proto], [{ entry: ctor, linkedWords: ['prototype'] }]);
    expect(ctor.preferences?.linked).toEqual(['id-2']);
    expect(proto.preferences?.linked).toEqual(['id-1']);

    const clean = stripBackupStudy({ ...ctor.value, study: undefined });
    expect('study' in clean).toBe(false);
    applyImportedStudy(ctor, ['ev-id-1-0'], { sentences: { '0': 'A constructor builds.' } });
    expect(ctor.preferences?.sentences?.['ev-id-1-0']).toBe('A constructor builds.');
  });
});
