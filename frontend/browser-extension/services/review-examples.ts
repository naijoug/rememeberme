import type { Definition, WordEntry } from '~/types';
import type { ReviewCard } from '~/types/review';
import { isDefinition } from './definition-utils';
import { hidePracticeAnswers } from './practice-source';

const MAX_SENTENCE = 1000;

export function meaningText(definition?: Definition): string {
  if (!isDefinition(definition)) return '';
  if (definition.translation) return definition.translation.text.trim();
  for (const meaning of definition.meanings) {
    for (const item of meaning.definitions) {
      const text = item.definition.trim();
      if (text) return text.slice(0, 2000);
    }
  }
  return '';
}

function sourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch {
    // A missing or invalid source does not invalidate the sentence.
  }
}

function excerpt(context: string, word: string): string {
  if (context.length <= MAX_SENTENCE) return context;
  // Find the first whole match before clipping. A literal "____" in the page
  // is not a reliable marker for where hidePracticeAnswers replaced the word.
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?<![\\p{L}\\p{N}'’_-])${escaped}(?![\\p{L}\\p{N}'’_-])`, 'iu').exec(context);
  if (!match) return '';
  const start = Math.max(0, match.index - 300);
  const end = start + MAX_SENTENCE - 2;
  // Clipping "recharge" to "charge" would create a false whole-word match.
  // Keep some context even when the neighbouring token spans the entire window.
  let before = context.slice(start, match.index);
  let after = context.slice(match.index + match[0].length, end);
  if (start) before = '…' + before.replace(/^\S+\s+(?=\S)/u, '');
  if (end < context.length) after = after.replace(/(?<=\S)\s+\S+$/u, '') + '…';
  return before + match[0] + after;
}

// A specific history hit may be older than the review window or only have a URL.
export function savedExample(entry: WordEntry, index: number) {
  const record = entry.history[index];
  if (!record) return;
  const word = entry.word.trim();
  const event = entry.study?.events[index];
  const chosen = event && entry.study && Object.hasOwn(entry.study.senses, event) ? entry.study.senses[event] : undefined;
  return {
    sentence: word && word.length <= 500 ? excerpt(record.context.trim(), word) : '',
    url: sourceUrl(record.url),
    meaning: chosen || meaningText(record.definition),
    chosenMeaning: !!chosen,
  };
}

export function reviewContent(entry: WordEntry): Pick<ReviewCard, 'word' | 'meaning' | 'examples'> {
  const word = entry.word.trim();
  const meaning = meaningText(entry.currentDefinition) || meaningText(entry.history.at(-1)?.definition);
  const indices = entry.history.slice(-20).map((_, i) => entry.history.length - 1 - i);
  const pin = entry.study?.pinned;
  if (pin) {
    const index = entry.study!.events.indexOf(pin);
    if (index >= 0) indices.unshift(index);
  }
  const examples: ReviewCard['examples'] = [];
  const seen = new Set<string>();
  if (!word || word.length > 500) return { word, meaning, examples };

  for (const index of indices) {
    const saved = savedExample(entry, index);
    if (!saved?.sentence) continue;
    const { sentence } = saved;
    const key = sentence.replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key)) continue;
    const masked = hidePracticeAnswers(sentence, [word]);
    if (masked === sentence || !/[\p{L}\p{N}]/u.test(masked)) continue;
    seen.add(key);
    examples.push({
      sentence, masked, url: saved.url,
      meaning: saved.meaning || meaning, currentMeaning: !saved.meaning && !!meaning,
      ...(saved.chosenMeaning ? { chosenMeaning: true } : {}),
    });
  }
  return { word, meaning, examples };
}
