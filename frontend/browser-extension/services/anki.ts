import type { WordEntry } from '~/types';
import { reviewContent, savedExample } from './review-examples';

export interface ExportFields { sentence: boolean; source: boolean }
export type ExportMatches = ReadonlyMap<string, { index: number }>;

export function ankiFields(entry: WordEntry, options: ExportFields, matches?: ExportMatches) {
  const hit = matches?.get(entry.id ?? entry.word);
  // Never substitute a different encounter's meaning, sentence or URL for a search hit.
  const defaultCard = hit ? undefined : reviewContent(entry);
  const example = hit ? savedExample(entry, hit.index) : defaultCard?.examples[0];
  const lines = [example?.meaning || defaultCard?.meaning || ''];
  if (options.sentence && example?.sentence) lines.push(example.sentence);
  if (options.source && example?.url) lines.push(example.url);
  return [entry.word.trim(), lines.filter(Boolean).join('\n')];
}

function quote(value: string) {
  return '"' + value.replaceAll('"', '""') + '"';
}

// Anki's text importer accepts quoted multi-line fields. Keep page text literal.
export function ankiFile(entries: WordEntry[], options: ExportFields, matches?: ExportMatches) {
  const lines = ['#separator:Tab', '#html:false', '#columns:Front\tBack'];
  for (const entry of entries) lines.push(ankiFields(entry, options, matches).map(quote).join('\t'));
  return lines.join('\n') + '\n';
}
