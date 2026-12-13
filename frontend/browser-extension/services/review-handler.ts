import type { ReviewMessage } from '~/types/review';
import { id, object, version } from '../../../contracts/api-v1';

export function parseReviewRequest(value: unknown, sender: { url?: string; frameId?: number }, popup: string): ReviewMessage | undefined {
  if (!object(value) || (value.type !== 'REVIEW_GET' && value.type !== 'REVIEW_ANSWER' && value.type !== 'REVIEW_RETRY')) return;
  if (sender.url?.split(/[?#]/)[0] !== popup || (sender.frameId ?? 0) !== 0) {
    throw new Error('Review requires the vocabulary popup.');
  }
  if (value.type === 'REVIEW_GET' && Object.keys(value).length === 1) return { type: value.type };
  if (value.type === 'REVIEW_RETRY' && Object.keys(value).length === 4 && id(value.scope)
    && id(value.entryId) && version(value.version) && value.version > 0) {
    return { type: value.type, scope: value.scope, entryId: value.entryId, version: value.version };
  }
  if (value.type === 'REVIEW_ANSWER' && Object.keys(value).length === 5 && id(value.scope)
    && id(value.entryId) && version(value.version)
    && (value.result === 'forgot' || value.result === 'fuzzy' || value.result === 'remembered')) {
    return { type: value.type, scope: value.scope, entryId: value.entryId, version: value.version, result: value.result };
  }
  throw new Error('Invalid review request.');
}
