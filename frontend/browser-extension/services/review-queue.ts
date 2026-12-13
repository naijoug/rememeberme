import type { StudyEntry } from './study';
import type { ReviewGrade, ReviewRetry, ReviewView } from '~/types/review';
import { id, nextVersion, nextReview, review, type WireEntry, type WireReview } from '../../../contracts/api-v1';
import { isDefinition } from './definition-utils';
import { reviewContent } from './review-examples';

export interface ReviewEntry extends StudyEntry {
  base?: WireEntry;
  localReview?: { version: number; schedule: WireReview };
}

export interface ReviewAdmissions {
  day: string;
  ids: string[];
  timezone?: string;
}

export function reviewDay(time: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(time);
  return ['year', 'month', 'day'].map(name => parts.find(part => part.type === name)!.value).join('-');
}

export function reviewAdmissions(timezone?: string, day?: string, ids?: string[]): ReviewAdmissions | undefined {
  if (!timezone || !day || !Array.isArray(ids) || ids.length > 20 || !ids.every(id)) return;
  try {
    if (day === reviewDay(Date.now(), timezone)) return { timezone, day, ids };
  } catch { /* An unsupported timezone must not block ordinary vocabulary sync. */ }
}

export function answerLocalReview(entry: ReviewEntry, result: ReviewGrade, at: number) {
  entry.localReview = {
    version: nextVersion(entry.localReview?.version ?? 0),
    schedule: nextReview(entry.localReview?.schedule ?? null, result, at),
  };
}

// Keep the original vocabulary and JSON backup representation separate from scheduling.
export function reviewQueue(entries: ReviewEntry[], scope: string, now: number, admissions: ReviewAdmissions,
  pending: Set<string>, account: boolean, retry?: ReviewRetry): ReviewView {
  const view: ReviewView = { scope, dueCount: 0, newCount: 0 };
  let firstDue: ReviewEntry | undefined, firstNew: ReviewEntry | undefined, retryEntry: ReviewEntry | undefined;
  let earliest = Infinity;
  for (const entry of entries) {
    if (entry.deleted || entry.base?.deleted || pending.has(entry.id) || (account && !entry.base)) continue;
    const schedule = account ? entry.base?.review : entry.localReview?.schedule;
    if (!schedule) {
      view.newCount++;
      if (!firstNew || entry.value.createdAt < firstNew.value.createdAt
        || (entry.value.createdAt === firstNew.value.createdAt && entry.id < firstNew.id)) firstNew = entry;
      continue;
    }
    if (!review(schedule)) throw new Error('Invalid review schedule.');
    if (schedule.dueAtMs > now) {
      view.nextDueAt = Math.min(view.nextDueAt ?? Infinity, schedule.dueAtMs);
      if (retry?.scope === scope && retry.entryId === entry.id) retryEntry = entry;
      continue;
    }
    view.dueCount++;
    if (!firstDue || schedule.dueAtMs < earliest || (schedule.dueAtMs === earliest && entry.id < firstDue.id)) {
      firstDue = entry;
      earliest = schedule.dueAtMs;
    }
  }
  view.newCount = Math.min(view.newCount, Math.max(0, 20 - admissions.ids.length));
  const entry = firstDue ?? (view.newCount ? firstNew : undefined);
  function project(entry: ReviewEntry, isNew: boolean, retrying = false) {
    const currentDefinition = entry.base?.definition;
    const version = account ? entry.base!.reviewVersion : entry.localReview?.version ?? 0;
    const study = entry.preferences && { ...entry.preferences, events: entry.events, scope };
    const content = reviewContent({ ...entry.value, study, currentDefinition: isDefinition(currentDefinition) ? currentDefinition : undefined });
    // A retry previews the next example, including when the normal prompt is pinned.
    const examples = content.examples;
    const offset = study?.pinned ? Number(retrying) : version;
    if (examples.length > 1) examples.push(...examples.splice(0, offset % examples.length));
    return { entryId: entry.id, version, isNew, ...content };
  }
  if (entry) view.card = project(entry, !firstDue);
  if (!firstDue && retryEntry && retry) {
    const version = account ? retryEntry.base!.reviewVersion : retryEntry.localReview?.version;
    if (version === retry.version) view.retryCard = project(retryEntry, false, true);
  }
  return view;
}
