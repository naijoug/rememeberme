import { lookupWord, record } from '../../../contracts/dictionary-lookup';

export interface VideoCue {
  video: number;
  seconds: number;
  sentence: string;
}

export interface VideoSnapshot {
  tabId: number;
  page: string;
  cues: VideoCue[];
}

export function cueWords(sentence: string): string[] {
  const tokens = sentence.match(/[\p{L}\p{N}\p{M}_]+(?:['’-][\p{L}\p{N}\p{M}_]+)*/gu) ?? [];
  return [...new Set(tokens.map(token => token.replaceAll('’', "'").toLowerCase()).filter(lookupWord))];
}

export function isVideoCue(value: unknown): value is VideoCue {
  return record(value) && typeof value.video === 'number' && Number.isInteger(value.video)
    && value.video >= 0 && value.video < 16
    && typeof value.seconds === 'number' && Number.isFinite(value.seconds)
    && value.seconds >= 0 && value.seconds <= 999_999_999.999
    && typeof value.sentence === 'string' && value.sentence.length <= 1_000 && !!value.sentence.trim();
}

export function isVideoPage(page: unknown): page is string {
  if (typeof page !== 'string' || page.length > 8_100) return false;
  try {
    const url = new URL(page);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

// Keep page queries and existing fragments intact. Only consume our own terminal marker.
const marker = /(?:^|&)rm-video=(\d{1,2})&t=(\d{1,9}(?:\.\d{1,3})?)$/;
export function withoutReplayMarker(hash: string) {
  const match = marker.exec(hash);
  return match && Number(match[1]) < 16 ? hash.slice(0, match.index) : hash;
}

export function videoLink(page: string, cue: VideoCue): string {
  if (!isVideoPage(page) || !isVideoCue(cue)) throw new Error('视频地址或时间无效。');
  const url = new URL(page);
  const hash = withoutReplayMarker(url.hash.slice(1));
  const seconds = Math.round(cue.seconds * 1000) / 1000;
  url.hash = (hash ? hash + '&' : '') + 'rm-video=' + cue.video + '&t=' + seconds;
  return url.href;
}

export function replayPoint(page: string) {
  if (!isVideoPage(page)) return;
  const match = marker.exec(new URL(page).hash.slice(1));
  if (match && Number(match[1]) < 16) return { video: Number(match[1]), seconds: Number(match[2]) };
}

export async function readVideo(): Promise<VideoSnapshot> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null || !isVideoPage(tab.url)) throw new Error('请在普通网页上打开视频。');
  const result: unknown = await browser.tabs.sendMessage(tab.id, { type: 'VIDEO_CUES', page: tab.url },
    { frameId: 0 }).catch(() => undefined);
  if (!record(result)) throw new Error('无法读取此页面，请刷新网页后重试。');
  if (result.disabled === true) throw new Error('此网站已停用或设置不可用，请检查网站设置。');
  if (result.page !== tab.url || !Array.isArray(result.cues) || result.cues.length > 30
    || !result.cues.every(isVideoCue)) throw new Error('页面或字幕已变化，请重新读取。');
  return { tabId: tab.id, page: tab.url, cues: result.cues };
}
