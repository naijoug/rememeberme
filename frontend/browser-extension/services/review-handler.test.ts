import { expect, it } from 'vitest';
import { parseReviewRequest } from './review-handler';

const popup = 'chrome-extension://fixture/popup.html';
const answer = { type: 'REVIEW_ANSWER', entryId: 'entry:1', scope: 'scope:1', version: 0, result: 'forgot' };

it('restricts both queue reads and grades to the top-level popup', () => {
  for (const message of [answer, { type: 'REVIEW_GET' }]) {
    expect(parseReviewRequest(message, { url: popup + '#main', frameId: 0 }, popup)).toEqual(message);
    for (const sender of [{}, { url: popup, frameId: 1 }, { url: popup + '.other' }, { url: 'https://example.test/popup.html' }]) {
      expect(() => parseReviewRequest(message, sender, popup)).toThrow('popup');
    }
  }
});

it('rejects invalid grades, caller-supplied times, and missing concurrency guards', () => {
  for (const patch of [{ version: -1 }, { version: 0.1 }, { result: 'easy' }, { result: ['forgot'] },
    { scope: undefined }, { entryId: '' }, { answeredAtMs: 0 }]) {
    expect(() => parseReviewRequest({ ...answer, ...patch }, { url: popup }, popup)).toThrow('Invalid review');
  }
});
