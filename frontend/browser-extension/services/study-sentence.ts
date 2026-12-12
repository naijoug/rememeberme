import { wholeTermPattern } from './practice-source';

export const MAX_SENTENCE = 1000;

export function studySentence(copies: Record<string, string> | undefined, event?: string): string | null {
  if (!copies || !event) return null;
  // Read missing keys too so an open editor observes a first copy saved elsewhere.
  const sentence = copies[event];
  return typeof sentence === 'string' && Object.hasOwn(copies, event) ? sentence : null;
}

export function canUseSentence(text: string, word: string) {
  const target = word.trim();
  if (!target || target.length > 500) return false;
  const masked = text.replace(wholeTermPattern(target), '____');
  return text !== masked && /[\p{L}\p{N}]/u.test(masked);
}

// A saved copy must work as a cloze without the automatic clipping used for raw history.
export function sentencePreview(text: string, word: string) {
  const sentence = text.trim();
  const target = word.trim();
  if (!sentence) return { error: '请输入例句。' };
  if (sentence.length > MAX_SENTENCE) return { error: '例句过长，请选中要保留的部分或缩短例句。' };
  if (!target || target.length > 500) return { error: '此词无法用于填空。' };
  const parts = sentence.split(wholeTermPattern(target));
  if (parts.length === 1) return { error: '请保留完整的目标词。' };
  const masked = parts.map((part, i) => i % 2 ? '____' : part).join('');
  if (masked === sentence || !/[\p{L}\p{N}]/u.test(masked)) return { error: '请保留一些上下文，方便回忆。' };
  return { sentence, parts, masked };
}
