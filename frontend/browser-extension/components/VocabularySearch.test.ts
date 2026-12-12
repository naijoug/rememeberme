import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, reactive, type App } from 'vue';
import type { HistoryRecord, WordEntry } from '~/types';
import VocabularyPanel from './VocabularyPanel.vue';

vi.mock('~/services/dictionary-categories', () => ({
  dictionaryCategories: {
    categories: [{ category: 'ket', label: 'KET', covered: 2, target: 2, excluded: 0, sourceUrl: 'https://example.org/ket' }],
    matches: (word: string, category: string) => !category || word !== 'excluded',
    forWord: () => [],
  },
}));
vi.mock('./WordPronunciation.vue', () => ({ default: { render: () => null } }));
vi.mock('./practice/PracticeRecords.vue', () => ({ default: { render: () => null } }));

let app: App;
let host: HTMLDivElement;
const get = <T extends HTMLElement = HTMLElement>(selector: string) => host.querySelector<T>(selector)!;
const texts = (selector: string) => [...host.querySelectorAll(selector)].map(node => node.textContent);

function record(context: string, url = ''): HistoryRecord {
  return { context, url, timestamp: 1, definition: { word: 'charge', phonetics: [], meanings: [] } };
}
function word(word: string, history: HistoryRecord[], count = 0, updatedAt = 1): WordEntry {
  return { word, history, count, createdAt: 1, updatedAt };
}
function mount(words: WordEntry[], loading = false) {
  host = document.createElement('div');
  document.body.append(host);
  const props = reactive({ words, loading });
  app = createApp({ render: () => h(VocabularyPanel, props, { review: () => h('div', { id: 'review' }) }) });
  app.mount(host);
  return props;
}
async function change(value: string, selector = 'input[type=search]') {
  const input = get<HTMLInputElement | HTMLSelectElement>(selector);
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  await nextTick();
}
async function click(selector: string) {
  get(selector).click();
  await nextTick();
}
afterEach(() => {
  app?.unmount();
  host?.remove();
  vi.restoreAllMocks();
});

describe('vocabulary search', () => {
  it('shows the latest matching encounter once, opens it beyond the first ten and keeps original numbers', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, this.classList.contains('search-match') ? 320 : 0, 350, 24);
    });
    const sentence = 'Earlier text. '.repeat(12) + 'Charge the Battery <img src=x onerror=alert(1)>';
    const history = [
      record('An older battery mention.'),
      record(sentence, 'https://Books.Example.org:8080/chapter?q=private'),
      ...Array.from({ length: 12 }, () => record('A fee for delivery.')),
    ];
    mount([{ ...word('charge', history), id: 'account-id' }]);
    await change('  BATTERY  ');
    expect(texts('.word-text')).toEqual(['charge']);
    expect(get('.word-summary').textContent).toContain('…');
    expect(get('.word-summary').textContent).toContain('Battery <img');
    expect(get('.match-domain').textContent).toBe('books.example.org');
    expect(get('.word-list').textContent).not.toContain('private');
    expect(get('.word-list img')).toBeNull();
    await click('.word-header');
    expect(get('#review')).toBeNull();
    expect(texts('.record-number')).toHaveLength(10);
    expect(texts('.record-entry[open] .record-number')).toEqual(['#2']);
    expect(get('.record-entry[open] .context-text').textContent).toBe(sentence);
    expect(texts('.record-entry[open] mark')).toEqual(['Battery']);
    expect(get('.history-item img')).toBeNull();
    expect(get('.detail-view').scrollTop).toBe(284);
    await click('.history-section button');
    expect(texts('.record-number')).toHaveLength(14);
    expect(new Set(texts('.record-number')).size).toBe(14);
  });

  it('matches only HTTP(S) hostnames, including a record with no sentence', async () => {
    mount([word('charge', [
      record('', 'http://Read.Example.org:7000/article'),
      record('A fee', 'https://read.example.org@other.test/read.example.org?q=read.example.org#read.example.org'),
      record('A fee', 'ftp://read.example.org'),
      record('A fee', 'javascript:read.example.org'),
      record('A fee', 'read.example.org'),
    ])]);
    await change('READ.example');
    expect(get('.match-domain').textContent).toBe('read.example.org');
    await click('.word-header');
    expect(texts('.record-entry[open] .record-number')).toEqual(['#1']);
    expect(get<HTMLAnchorElement>('.record-entry[open] a').href).toBe('http://read.example.org:7000/article');
    await click('.back-link');
    await change('article');
    expect(get('.word-item')).toBeNull();
  });

  it('combines literal context matches with spelling, category and sort, and restores scroll on back', async () => {
    const sort = '[aria-label="Sort vocabulary"]';
    const category = '[aria-label="Filter vocabulary by word list"]';
    mount([
      word('charge', [record('Cost [a+b] today.', 'javascript:alert(1)')], 0, 5),
      word('excluded', [record('[a+b]')], 20, 10),
      word('[a+b]', [], 3, 2),
      word('skip', [record('aaab')]),
    ]);
    await change('[A+B]');
    await change('ket', category);
    expect(texts('.word-text')).toEqual(['[a+b]', 'charge']);
    await change('updatedAt', sort);
    expect(texts('.word-text')).toEqual(['charge', '[a+b]']);
    const list = get('.word-list');
    list.scrollTop = 76;
    list.dispatchEvent(new Event('scroll'));
    await click('.word-header');
    expect(texts('.record-entry[open] mark')).toEqual(['[a+b]']);
    expect(get('.history-item a')).toBeNull();
    await click('.back-link');
    expect(get<HTMLInputElement>('input[type=search]').value).toBe('[A+B]');
    expect(get<HTMLSelectElement>(category).value).toBe('ket');
    expect(get<HTMLSelectElement>(sort).value).toBe('updatedAt');
    expect(get('.word-list').scrollTop).toBe(76);
    await change('cha');
    expect(get('.word-list').scrollTop).toBe(0);
    await click('.word-header');
    expect(get('.record-entry[open]')).toBeNull();
  });

  it('places the review slot between controls and results only on the loaded, nonempty home', async () => {
    const props = mount([word('charge', [])], true);
    expect(get('#review')).toBeNull();
    props.loading = false;
    await nextTick();
    expect(get('.list-tools + #review + .word-list')).not.toBeNull();
    await change('missing');
    expect(get('#review')).not.toBeNull();
    await click('[aria-label="Settings"]');
    expect(get('#review')).toBeNull();
    await click('.settings-back');
    props.words = [];
    await nextTick();
    expect(get('#review')).toBeNull();
  });
});
