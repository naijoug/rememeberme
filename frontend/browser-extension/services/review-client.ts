import type { BackgroundResponse } from '~/types';
import type { ReviewGrade, ReviewMessage, ReviewRetry, ReviewView } from '~/types/review';

async function request(message: ReviewMessage): Promise<ReviewView> {
  const reply: BackgroundResponse<ReviewView> | undefined = await browser.runtime.sendMessage(message);
  if (!reply) throw new Error('Refresh today’s review to check your progress.');
  if (!reply.success) throw new Error(reply.error);
  return reply.data;
}

export function getReview(retry?: ReviewRetry) {
  return request(retry ? { ...retry } : { type: 'REVIEW_GET' });
}

export async function answerReview(view: ReviewView, result: ReviewGrade) {
  if (!view.card) throw new Error('This card is no longer available.');
  const { entryId, version } = view.card;
  return request({ type: 'REVIEW_ANSWER', scope: view.scope, entryId, version, result });
}

export function watchReview(callback: () => void) {
  // The background publishes this invalidation after vocabulary commits and owner switches.
  const onChange = (message: unknown) => {
    if (message && typeof message === 'object' && 'type' in message && message.type === 'PRACTICE_CHANGED') callback();
  };
  browser.runtime.onMessage?.addListener(onChange);
  const timer = setInterval(callback, 60_000);
  return () => {
    browser.runtime.onMessage?.removeListener(onChange);
    clearInterval(timer);
  };
}
