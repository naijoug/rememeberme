import type { HistoryRecord } from '~/types';
import { siteHostname } from '~/services/site-settings';

export interface HistoryMatch {
  index: number;
  hostname: string;
  snippet: string;
  contextQuery: string;
}

// Keep a late match visible near the start of a single fixed-height summary line.
function excerpt(text: string, offset: number, length: number) {
  const start = Math.max(0, offset - 10);
  const end = Math.max(start + 80, offset + length);
  return (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

export function findHistoryMatch(history: HistoryRecord[], query: string): HistoryMatch | undefined {
  for (let index = history.length - 1; index >= 0; index--) {
    const { context, url } = history[index];
    const hostname = url ? siteHostname(url) ?? '' : '';
    const offset = context.toLowerCase().indexOf(query);
    if (offset < 0 && !hostname.includes(query)) continue;
    return {
      index, hostname,
      snippet: excerpt(context, Math.max(0, offset), query.length),
      contextQuery: offset >= 0 ? query : '',
    };
  }
}
