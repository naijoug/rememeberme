import type { BackgroundResponse } from '~/types';
import { record } from '../../../contracts/dictionary-lookup';
import { lookupForSave } from './bilingual-lookup';
import { cloudVocabulary } from './cloud-vocabulary';
import { dictionaryService } from './dictionary';
import { siteSettings } from './site-settings';
import { translationService } from './translation';
import { cueWords, isVideoCue, isVideoPage, videoLink } from './video-cues';

async function checkTarget(tabId: number, page: string) {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== tabId || tab.url !== page) throw new Error('当前网页已变化，请重新读取字幕。');
  if (!(await siteSettings.access(tab.url)).enabled) throw new Error('此网站已停用或设置不可用。');
}

export async function handleVideoMessage(message: unknown, sender: { url?: string; frameId?: number }):
Promise<BackgroundResponse<unknown> | undefined> {
  if (!record(message) || message.type !== 'VIDEO_SAVE') return;
  try {
    if (sender.url?.split(/[?#]/)[0] !== browser.runtime.getURL('/popup.html') || (sender.frameId ?? 0) !== 0) {
      throw new Error('请从扩展弹窗保存字幕单词。');
    }
    const { tabId, page, cue, word } = message;
    if (typeof tabId !== 'number' || !Number.isSafeInteger(tabId) || !isVideoPage(page)
      || !isVideoCue(cue) || typeof word !== 'string' || !cueWords(cue.sentence).includes(word)) {
      throw new Error('字幕内容无效，请重新读取。');
    }
    const timestamp = Date.now();
    const writer = await cloudVocabulary.captureWriter();
    await checkTarget(tabId, page);
    // Like the selection card, allow an explicit save even if both sources are offline.
    const definition = await lookupForSave(word, dictionaryService, translationService)
      .catch(() => ({ word, phonetics: [], meanings: [] }));
    await checkTarget(tabId, page);
    await writer.saveWord(word, definition, cue.sentence, videoLink(page, cue), timestamp);
    return { success: true, data: null };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : '字幕保存失败，请重试。' };
  }
}
