import { describe, expect, it } from 'vitest';
import type { Definition, HistoryRecord, WordEntry } from '~/types';
import { reviewContent } from './review-examples';

function definition(text = ''): Definition {
  return {
    word: 'charge', phonetics: [],
    meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: text }] }],
  };
}

function record(context: string, text = '', url = ''): HistoryRecord {
  return { context, definition: definition(text), url, timestamp: 1 };
}

function entry(history: HistoryRecord[], word = 'charge'): WordEntry {
  return { word, history, count: 0, createdAt: 1, updatedAt: 1 };
}

describe('reviewContent', () => {
  it('keeps each encounter together, newest first, after a count reset', () => {
    const value = entry([
      record('They charge a fee.', 'ask for payment', 'http://test.example/fee'),
      record('Charge the battery.', 'supply power', 'https://test.example/power'),
    ]);
    value.currentDefinition = {
      ...definition('current'), translation: { text: ' 收费 ', source: 'magpie', target: 'zh-CN' },
    };
    const original = structuredClone(value);
    expect(reviewContent(value)).toEqual({
      word: 'charge', meaning: '收费',
      examples: [
        { sentence: 'Charge the battery.', masked: '____ the battery.', meaning: 'supply power',
          currentMeaning: false, url: 'https://test.example/power' },
        { sentence: 'They charge a fee.', masked: 'They ____ a fee.', meaning: 'ask for payment',
          currentMeaning: false, url: 'http://test.example/fee' },
      ],
    });
    expect(value).toEqual(original);
  });

  it('uses the latest saved meaning when current text is missing and labels the fallback', () => {
    const value = entry([record('They charge a fee.'), record('', '  pay  ')]);
    value.currentDefinition = definition(' ');
    expect(reviewContent(value)).toMatchObject({
      meaning: 'pay', examples: [{ meaning: 'pay', currentMeaning: true }],
    });
    value.currentDefinition = definition('updated');
    expect(reviewContent(value).examples[0]).toMatchObject({ meaning: 'updated', currentMeaning: true });
    expect(reviewContent(entry([record('They charge a fee.')])).examples[0])
      .toMatchObject({ meaning: '', currentMeaning: false });
  });

  it('returns a word card for missing, uninformative or unmatched contexts', () => {
    expect(reviewContent(entry([]))).toEqual({ word: 'charge', meaning: '', examples: [] });
    const value = entry([record('  '), record('Charge!'), record('Recharge it.', 'pay')]);
    expect(reviewContent(value)).toEqual({ word: 'charge', meaning: 'pay', examples: [] });
  });

  it('limits the search to the last twenty records before dropping unusable and duplicate sentences', () => {
    const value = entry([
      record('Too old to charge.'), ...Array.from({ length: 18 }, () => record('')),
      record('  They   charge a fee. ', 'old'), record('They CHARGE a fee.', 'new'),
    ]);
    expect(reviewContent(value).examples).toMatchObject([{ sentence: 'They CHARGE a fee.', meaning: 'new' }]);
  });

  it('masks every whole occurrence and respects compound and Unicode boundaries', () => {
    const sentence = "Charge, CHARGE! charge-up recharge charge2 écharge charge_ charge’s charge's.";
    expect(reviewContent(entry([record(sentence)])).examples[0].masked)
      .toBe("____, ____! charge-up recharge charge2 écharge charge_ charge’s charge's.");
    expect(reviewContent(entry([record('A well-known, WELL-KNOWN phrase.')], 'well-known')).examples[0].masked)
      .toBe('A ____, ____ phrase.');
  });

  it.each(['javascript:alert(1)', 'data:text/html,hi', 'file:///tmp/x', '//test.example', 'invalid'])(
    'keeps markup and regex punctuation literal and drops unsafe source %s', url => {
      const sentence = '<b>a.*</b> and apple <img src=x onerror=alert(1)>';
      const example = reviewContent(entry([record(sentence, '<b>meaning</b>', url)], 'a.*')).examples[0];
      expect(example.sentence).toBe(sentence);
      expect(example.masked).toBe('<b>____</b> and apple <img src=x onerror=alert(1)>');
      expect(example.meaning).toBe('<b>meaning</b>');
      expect(example.url).toBeUndefined();
    },
  );

  it('keeps a late literal match in a bounded excerpt despite earlier blanks and partial matches', () => {
    const context = '____ recharge '.repeat(2000) + 'Please charge it and CHARGE again. ' + 'x'.repeat(2000);
    const example = reviewContent(entry([record(context)])).examples[0];
    expect(example.sentence.length).toBeLessThanOrEqual(1000);
    expect(example.sentence).toContain('Please charge it and CHARGE again.');
    expect(example.masked).toContain('Please ____ it and ____ again.');
    expect(example.sentence).toMatch(/^….*…$/);
  });

  it('does not turn clipped compounds at either edge into extra blanks', () => {
    const context = 'x'.repeat(300) + 'recharge before '.padEnd(302)
      + 'charge now'.padEnd(692) + 'charge-up and more';
    const example = reviewContent(entry([record(context)])).examples[0];
    expect(example.masked.match(/____/g)).toHaveLength(1);
  });

  it('keeps a match next to an unusually long token', () => {
    const example = reviewContent(entry([record('x'.repeat(5000) + ' charge.')])).examples[0];
    expect(example.masked).toMatch(/^…x+ ____\.$/);
  });
});
