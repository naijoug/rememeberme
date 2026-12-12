export type ReviewGrade = 'forgot' | 'fuzzy' | 'remembered';

export interface ReviewExample {
  sentence: string;
  masked: string;
  meaning: string;
  url?: string;
  currentMeaning: boolean;
  chosenMeaning?: boolean;
}

export interface ReviewCard {
  entryId: string;
  version: number;
  word: string;
  isNew: boolean;
  meaning: string;
  examples: ReviewExample[];
}

export interface ReviewView {
  scope: string;
  dueCount: number;
  newCount: number;
  nextDueAt?: number;
  card?: ReviewCard;
  retryCard?: ReviewCard;
  blocked?: string;
}

export type ReviewRetry = { type: 'REVIEW_RETRY'; scope: string; entryId: string; version: number };

export type ReviewMessage =
  | { type: 'REVIEW_GET' }
  | ReviewRetry
  | { type: 'REVIEW_ANSWER'; scope: string; entryId: string; version: number; result: ReviewGrade };
