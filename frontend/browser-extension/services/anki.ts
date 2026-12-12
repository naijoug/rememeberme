import type { WordEntry } from '~/types';
import { reviewContent } from './review-examples';

export interface ExportFields { sentence: boolean; source: boolean }

export function ankiFields(entry: WordEntry, options: ExportFields) {
  const { word, meaning, examples } = reviewContent(entry);
  const example = examples[0];
  const lines = [example?.meaning || meaning];
  if (options.sentence && example) lines.push(example.sentence);
  if (options.source && example?.url) lines.push(example.url);
  return [word, lines.filter(Boolean).join('\n')];
}

function quote(value: string) {
  return '"' + value.replaceAll('"', '""') + '"';
}

// Anki's text importer accepts quoted multi-line fields. Keep page text literal.
export function ankiFile(entries: WordEntry[], options: ExportFields) {
  const lines = ['#separator:Tab', '#html:false', '#columns:Front\tBack'];
  for (const entry of entries) lines.push(ankiFields(entry, options).map(quote).join('\t'));
  return lines.join('\n') + '\n';
}
