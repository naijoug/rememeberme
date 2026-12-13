import { describe, expect, it } from 'vitest';
import {
  clampSourcePrivacy,
  MAX_SYNC_CONTEXT_LENGTH,
  MAX_SYNC_URL_LENGTH,
  normalizeSourcePrivacy,
  operationHasSources,
  sanitizeSyncContext,
  sanitizeSyncURL,
  sourceEventFields,
  sourceWireAllowed,
  stripDisallowedSources,
} from './source-privacy';
import type { WireOperation } from '../../../contracts/api-v1';

const def = { word: 'test', phonetics: [], meanings: [] };

describe('source-privacy', () => {
  it('defaults to off and enforces syncURLs requires syncContext', () => {
    expect(normalizeSourcePrivacy()).toEqual({ context: false, urls: false });
    expect(normalizeSourcePrivacy({ context: false, urls: true })).toEqual({ context: false, urls: false });
    expect(normalizeSourcePrivacy({ context: true, urls: false })).toEqual({ context: true, urls: false });
    expect(normalizeSourcePrivacy({ context: true, urls: true })).toEqual({ context: true, urls: true });
    expect(clampSourcePrivacy({ context: false, urls: false }, { syncContext: true, syncURLs: true }))
      .toEqual({ context: false, urls: false });
    expect(clampSourcePrivacy({ context: true, urls: true }, { syncContext: false, syncURLs: true }))
      .toEqual({ context: false, urls: false });
  });

  it('sanitizes context length safely without splitting UTF-16 surrogate pairs', () => {
    expect(sanitizeSyncContext('')).toBeUndefined();
    expect(sanitizeSyncContext('   \n\t  ')).toBeUndefined();
    expect(sanitizeSyncContext('  Hello world.  ')).toBe('Hello world.');
    const boundary = 'a'.repeat(MAX_SYNC_CONTEXT_LENGTH - 1) + '😀';
    const truncated = sanitizeSyncContext(boundary)!;
    expect(truncated.length).toBe(MAX_SYNC_CONTEXT_LENGTH - 1);
    expect(truncated.endsWith('a')).toBe(true);
  });

  it('allows only HTTP(S) URLs without embedded credentials within the protocol length limit', () => {
    expect(sanitizeSyncURL('https://example.test/path?q=1#top')).toBe('https://example.test/path?q=1#top');
    expect(sanitizeSyncURL('http://example.test/')).toBe('http://example.test/');
    expect(sanitizeSyncURL('https://user:pass@example.test/private')).toBeUndefined();
    expect(sanitizeSyncURL('https://user@example.test/private')).toBeUndefined();
    expect(sanitizeSyncURL('file:///Users/alice/secret.html')).toBeUndefined();
    expect(sanitizeSyncURL('chrome://extensions/')).toBeUndefined();
    expect(sanitizeSyncURL('chrome-extension://abc/popup.html')).toBeUndefined();
    expect(sanitizeSyncURL('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeSyncURL('not a url')).toBeUndefined();
    const tooLong = 'https://example.test/' + 'x'.repeat(MAX_SYNC_URL_LENGTH);
    expect(sanitizeSyncURL(tooLong)).toBeUndefined();
  });

  it('projects minimal event fields when disabled and honors privacy flags when enabled', () => {
    const record = { context: 'Sample sentence.', url: 'https://example.test/page' };
    expect(sourceEventFields(record, { context: false, urls: false })).toEqual({});
    expect(sourceEventFields(record, { context: false, urls: true })).toEqual({});
    expect(sourceEventFields(record, { context: true, urls: false })).toEqual({ context: 'Sample sentence.' });
    expect(sourceEventFields(record, { context: true, urls: true })).toEqual({
      context: 'Sample sentence.',
      url: 'https://example.test/page',
    });
  });

  it('checks frozen wire operations against consent, sourceRevision, and pending removal', () => {
    const recordOp: WireOperation = {
      operationId: 'op-1', entryId: 'entry-1', kind: 'record', sourceRevision: 2,
      payload: { event: { id: 'ev-1', timestamp: 1, definition: def, context: 'ctx', url: 'https://example.test' } },
    };
    expect(operationHasSources(recordOp)).toBe(true);
    expect(sourceWireAllowed(recordOp, { context: true, urls: true }, 2)).toBe(true);
    expect(sourceWireAllowed(recordOp, { context: true, urls: false }, 2)).toBe(false);
    expect(sourceWireAllowed(recordOp, { context: true, urls: true }, 3)).toBe(false);
    expect(sourceWireAllowed(recordOp, { context: true, urls: true }, 2, { requestId: 'r1', sourceRevision: 2 })).toBe(false);

    const strippedUrl = stripDisallowedSources(recordOp, { context: true, urls: false }, 2)!;
    expect(strippedUrl.sourceRevision).toBe(2);
    expect(strippedUrl.payload.event).toEqual({ id: 'ev-1', timestamp: 1, definition: def, context: 'ctx' });

    const strippedRevision = stripDisallowedSources(recordOp, { context: true, urls: true }, 3)!;
    expect(strippedRevision.sourceRevision).toBeUndefined();
    expect(strippedRevision.payload.event).toEqual({ id: 'ev-1', timestamp: 1, definition: def });

    const enrichOp: WireOperation = {
      operationId: 'op-2', entryId: 'entry-1', kind: 'enrichSource', sourceRevision: 2,
      payload: { events: [{ id: 'ev-1', url: 'https://example.test' }] },
    };
    expect(stripDisallowedSources(enrichOp, { context: true, urls: false }, 2)).toBeNull();
    expect(stripDisallowedSources(enrichOp, { context: true, urls: true }, 3)).toBeNull();
  });
});
