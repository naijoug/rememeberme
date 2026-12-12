import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleVideoMessage } from './video-handler';

const { getDefinition, translate, saveWord, captureWriter, access } = vi.hoisted(() => ({
  getDefinition: vi.fn(), translate: vi.fn(), saveWord: vi.fn(), captureWriter: vi.fn(), access: vi.fn(),
}));
vi.mock('./cloud-vocabulary', () => ({ cloudVocabulary: { captureWriter } }));
vi.mock('./dictionary', () => ({ dictionaryService: { getDefinition } }));
vi.mock('./translation', () => ({ translationService: { translate } }));
vi.mock('./site-settings', () => ({ siteSettings: { access } }));

const page = 'https://watch.test/lesson?unit=3';
const sender = { url: 'chrome-extension://test/popup.html', frameId: 0 };
const cue = { video: 0, sentence: 'Keep going.', seconds: 13.25 };
const message = { type: 'VIDEO_SAVE', word: 'keep', page, tabId: 5, cue };
const definition = { word: 'keep', phonetics: [], meanings: [] };
const query = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('browser', { runtime: { getURL: () => sender.url }, tabs: { query } });
  query.mockResolvedValue([{ id: 5, url: page }]);
  access.mockResolvedValue({ enabled: true });
  getDefinition.mockResolvedValue(definition);
  translate.mockResolvedValue({ text: '保持' });
  captureWriter.mockResolvedValue({ saveWord });
});
afterEach(() => { vi.unstubAllGlobals(); });

it('looks up only the selected word, saves a normal encounter and keeps media time in the URL', async () => {
  const before = Date.now();
  expect(await handleVideoMessage(message, sender)).toEqual({ success: true, data: null });
  expect(getDefinition).toHaveBeenCalledWith('keep');
  expect(translate).toHaveBeenCalledWith('keep');
  expect(captureWriter.mock.invocationCallOrder[0]).toBeLessThan(getDefinition.mock.invocationCallOrder[0]);
  expect(saveWord).toHaveBeenCalledWith('keep', { ...definition, translation: { text: '保持' } },
    cue.sentence, page + '#rm-video=0&t=13.25', expect.any(Number));
  expect(saveWord.mock.calls[0][4]).toBeGreaterThanOrEqual(before);
  expect(access).toHaveBeenCalledTimes(2);
});

it('allows an offline save, surfaces storage failures and never retries a write', async () => {
  getDefinition.mockRejectedValue(new Error('offline'));
  translate.mockRejectedValue(new Error('offline'));
  saveWord.mockRejectedValue(new Error('storage full'));
  expect(await handleVideoMessage(message, sender)).toEqual({ success: false, error: 'storage full' });
  expect(saveWord.mock.calls[0][1]).toEqual(definition);
  expect(saveWord).toHaveBeenCalledOnce();
});

it('rejects non-popup senders, forged inputs and disabled websites before lookup', async () => {
  expect(await handleVideoMessage({ type: 'GET_WORDS' }, sender)).toBeUndefined();
  for (const bad of [{ url: page }, { ...sender, frameId: 1 }, { url: sender.url + '.fake' }]) {
    expect((await handleVideoMessage(message, bad))?.success).toBe(false);
  }
  for (const override of [{ page: 'file:///bad' }, { word: 'unrelated' }, { tabId: 7 },
    { cue: { ...cue, seconds: -1 } }, { cue: { ...cue, sentence: 'keep'.repeat(500) } }]) {
    expect((await handleVideoMessage({ ...message, ...override }, sender))?.success).toBe(false);
  }
  access.mockResolvedValue({ enabled: false });
  expect((await handleVideoMessage(message, sender))?.success).toBe(false);
  expect(getDefinition).not.toHaveBeenCalled();
  expect(translate).not.toHaveBeenCalled();
  expect(saveWord).not.toHaveBeenCalled();
});

it.each(['navigation', 'disable'])('rechecks the active tab and site after lookup on %s', async mode => {
  getDefinition.mockImplementation(async () => {
    if (mode === 'disable') access.mockResolvedValue({ enabled: false });
    else query.mockResolvedValue([{ id: 5, url: page + '&changed' }]);
    return definition;
  });
  expect((await handleVideoMessage(message, sender))?.success).toBe(false);
  expect(saveWord).not.toHaveBeenCalled();
});
