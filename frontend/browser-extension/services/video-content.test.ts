import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { installVideoCapture } from './video-content';
import { cueWords, readVideo, replayPoint, videoLink } from './video-cues';

const page = 'https://watch.test/lesson?id=11#part';
const popup = 'chrome-extension://test/popup.html';
const cue = { video: 1, seconds: 32.145, sentence: 'Let’s read.' };
const access = vi.fn(), addListener = vi.fn(), removeListener = vi.fn();
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('location', { href: page });
  access.mockResolvedValue({ success: true, data: { enabled: true } });
  vi.stubGlobal('browser', {
    runtime: { getURL: () => popup, sendMessage: access, onMessage: { addListener, removeListener } },
    tabs: {
      query: vi.fn().mockResolvedValue([{ id: 12, url: page }]),
      sendMessage: vi.fn((_id, message) => new Promise(resolve => addListener.mock.calls[0][0](message, { url: popup }, resolve))),
    },
  });
});
afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function video(ready = true, tracks: unknown[] = []) {
  const player = document.createElement('video');
  Object.defineProperties(player, {
    readyState: { value: ready ? 1 : 0, configurable: true },
    duration: { value: 100 },
    currentTime: { value: 33, writable: true },
    textTracks: { value: tracks },
  });
  document.body.append(player);
  return player;
}

it('keeps only complete English tokens, including contractions and hyphenated words', () => {
  expect(cueWords("Let’s LET'S read well-known café 中文 1st a_b 42 A!")).toEqual(["let's", 'read', 'well-known', 'a']);
});

it('reads active and nearby subtitle text only on popup request, with a bounded search', async () => {
  const active = { text: '<v Sue>Let’s read.', startTime: cue.seconds, endTime: 34,
    getCueAsHTML: vi.fn(() => document.createTextNode(cue.sentence)) };
  const ignored = { text: 'Other text', startTime: 0, endTime: 1 };
  const track = { kind: 'captions', mode: 'showing', activeCues: [active],
    cues: [ignored, active, { text: 'Next!', startTime: 35, endTime: 40 }] };
  video(true, [{ ...track, kind: 'metadata' }, { ...track, mode: 'disabled' }]);
  video(true, [{ ...track, get cues() { throw new Error('unreadable'); } }, track]);
  stop = installVideoCapture();
  expect(access).not.toHaveBeenCalled();
  expect(active.getCueAsHTML).not.toHaveBeenCalled();
  expect(addListener.mock.calls[0][0]({ type: 'VIDEO_CUES', page }, { url: page }, vi.fn())).toBe(false);
  expect(access).not.toHaveBeenCalled();
  const result = await readVideo();
  expect(browser.tabs.sendMessage).toHaveBeenCalledWith(12, { type: 'VIDEO_CUES', page }, { frameId: 0 });
  expect(access).toHaveBeenCalledWith({ type: 'SITE_ACCESS' });
  expect(result.cues[0]).toEqual(cue);
  expect(result.cues.map(item => item.sentence)).toEqual([cue.sentence, 'Next!', 'Other text']);
  expect(active.getCueAsHTML).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});

it('handles absent subtitles, disabled sites and navigation without exposing text', async () => {
  stop = installVideoCapture();
  expect((await readVideo()).cues).toEqual([]);
  access.mockResolvedValueOnce({ success: true, data: { enabled: false } });
  await expect(readVideo()).rejects.toThrow('已停用');
  location.href = 'https://changed.test/';
  await expect(readVideo()).rejects.toThrow('已变化');
  expect(access).toHaveBeenCalledTimes(2);
});

it('reopens a saved HTTP(S) link and seeks the selected player once after metadata arrives', async () => {
  const link = videoLink(page, cue);
  expect(link).toBe(page + '&rm-video=1&t=32.145');
  expect(videoLink(link, cue)).toBe(link);
  location.href = link;
  stop = installVideoCapture();
  const other = video();
  const target = video(false);
  expect(access).not.toHaveBeenCalled();
  Object.defineProperty(target, 'readyState', { value: 1 });
  target.dispatchEvent(new Event('loadedmetadata'));
  await vi.waitFor(() => expect(target.currentTime).toBe(32.145));
  expect(other.currentTime).toBe(33);
  expect(target.paused).toBe(true);
  target.currentTime = 40;
  target.dispatchEvent(new Event('loadedmetadata'));
  expect(access).toHaveBeenCalledOnce();
  expect(target.currentTime).toBe(40);
});

it('ignores unrelated, unsafe and malformed links and refuses invalid timestamps', () => {
  expect(replayPoint(page + '&t=2')).toBeUndefined();
  expect(replayPoint('javascript:alert(1)#rm-video=0&t=3')).toBeUndefined();
  expect(replayPoint(page + '&rm-video=1&t=-1')).toBeUndefined();
  expect(() => videoLink('file:///video', cue)).toThrow();
  expect(() => videoLink(page, { ...cue, seconds: Infinity })).toThrow();
});

it.each(['disabled', 'invalidated', 'immediate'])('checks site policy before immediate replay (%s)', async mode => {
  location.href = videoLink('http://watch.test/', { ...cue, video: 0, seconds: 0 });
  const target = video();
  access.mockResolvedValue({ success: true, data: { enabled: mode !== 'disabled' } });
  stop = installVideoCapture();
  if (mode === 'invalidated') {
    stop();
    expect(removeListener).toHaveBeenCalledWith(addListener.mock.calls[0][0]);
    stop = undefined;
  }
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(target.currentTime).toBe(mode === 'immediate' ? 0 : 33);
});
