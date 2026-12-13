import { object, type Json, type WireOperation } from '../../../contracts/api-v1';

export interface SourcePrivacy {
  context: boolean;
  urls: boolean;
}

export interface SourceRemovalRequest {
  requestId: string;
  sourceRevision: number;
}

export interface KnownEventSource {
  sourceRevision: number;
  context?: string;
  url?: string;
}

export const MAX_SYNC_CONTEXT_LENGTH = 16_384;
export const MAX_SYNC_URL_LENGTH = 8_192;

export const DEFAULT_SOURCE_PRIVACY: SourcePrivacy = Object.freeze({ context: false, urls: false });

export function normalizeSourcePrivacy(input?: Partial<SourcePrivacy> | null): SourcePrivacy {
  const context = input?.context === true;
  return { context, urls: context && input?.urls === true };
}

export function clampSourcePrivacy(
  local: Partial<SourcePrivacy> | undefined,
  server: { syncContext?: boolean; syncURLs?: boolean },
): SourcePrivacy {
  const context = local?.context === true && server.syncContext === true;
  const urls = context && local?.urls === true && server.syncURLs === true;
  return { context, urls };
}

export function sanitizeSyncContext(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= MAX_SYNC_CONTEXT_LENGTH) return trimmed;
  let end = MAX_SYNC_CONTEXT_LENGTH;
  const code = trimmed.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end--;
  return trimmed.slice(0, end);
}

export function sanitizeSyncURL(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
  if (parsed.username || parsed.password) return undefined;
  const href = parsed.href;
  if (href.length > MAX_SYNC_URL_LENGTH) return undefined;
  return href;
}

export function sourceEventFields(
  record: { context?: unknown; url?: unknown },
  privacy: SourcePrivacy,
): { context?: string; url?: string } {
  const normalized = normalizeSourcePrivacy(privacy);
  if (!normalized.context) return {};
  const context = sanitizeSyncContext(record.context);
  const url = normalized.urls ? sanitizeSyncURL(record.url) : undefined;
  return {
    ...(context ? { context } : {}),
    ...(url ? { url } : {}),
  };
}

export function operationSourceEvents(operation: WireOperation): Array<Record<string, Json>> {
  const payload = operation.payload;
  if (object(payload.event)) return [payload.event as Record<string, Json>];
  if (Array.isArray(payload.events)) {
    return payload.events.filter(object) as Array<Record<string, Json>>;
  }
  return [];
}

export function operationHasSources(operation: WireOperation): boolean {
  return operationSourceEvents(operation).some(
    event => (typeof event.context === 'string' && event.context.length > 0)
      || (typeof event.url === 'string' && event.url.length > 0),
  );
}

/**
 * Mirrors Apple `LocalRepository.sourceWireAllowed(_:)` in `SourcePrivacy.swift`:
 * block all sends while a source removal is pending, and allow source-bearing
 * operations only when the frozen revision and local opt-in still permit every field.
 */
export function sourceWireAllowed(
  operation: WireOperation,
  privacy: SourcePrivacy,
  sourceRevision: number,
  pendingSourceRemoval?: SourceRemovalRequest,
): boolean {
  if (pendingSourceRemoval) return false;
  if (!operationHasSources(operation)) return true;
  const normalized = normalizeSourcePrivacy(privacy);
  if ((operation.sourceRevision ?? 0) !== sourceRevision) return false;
  return operationSourceEvents(operation).every(
    event => (!(typeof event.context === 'string' && event.context.length > 0) || normalized.context)
      && (!(typeof event.url === 'string' && event.url.length > 0) || normalized.urls),
  );
}

/**
 * Sanitizes an unfrozen (never-sent) outbox operation if source consent was revoked
 * or the cloud source revision advanced before the request was frozen for transmission.
 * Returns `null` when an unsent `enrichSource` operation has nothing left to send.
 */
export function stripDisallowedSources(
  operation: WireOperation,
  privacy: SourcePrivacy,
  sourceRevision: number,
): WireOperation | null {
  if (!operationHasSources(operation)) return operation;
  const normalized = normalizeSourcePrivacy(privacy);
  if (sourceWireAllowed(operation, normalized, sourceRevision)) return operation;

  const revisionChanged = (operation.sourceRevision ?? 0) !== sourceRevision;
  const allowContext = !revisionChanged && normalized.context;
  const allowURLs = !revisionChanged && normalized.urls;

  if (operation.kind === 'enrichSource') {
    if (!allowContext) return null;
    const rawEvents = Array.isArray(operation.payload.events) ? operation.payload.events : [];
    const filtered: Record<string, Json>[] = [];
    for (const raw of rawEvents) {
      if (!object(raw) || typeof raw.id !== 'string') continue;
      const next: Record<string, Json> = { id: raw.id };
      if (allowContext && typeof raw.context === 'string' && raw.context.length > 0) next.context = raw.context;
      if (allowURLs && typeof raw.url === 'string' && raw.url.length > 0) next.url = raw.url;
      if (next.context !== undefined || next.url !== undefined) filtered.push(next);
    }
    if (!filtered.length) return null;
    return {
      ...operation,
      sourceRevision,
      payload: { events: filtered },
    };
  }

  const next = structuredClone(operation);
  const cleanEvent = (event: Record<string, Json>) => {
    if (!allowContext) delete event.context;
    if (!allowURLs) delete event.url;
  };
  if (object(next.payload.event)) cleanEvent(next.payload.event as Record<string, Json>);
  else if (Array.isArray(next.payload.events)) {
    for (const event of next.payload.events) if (object(event)) cleanEvent(event as Record<string, Json>);
  }
  if (!operationHasSources(next)) delete next.sourceRevision;
  return next;
}
