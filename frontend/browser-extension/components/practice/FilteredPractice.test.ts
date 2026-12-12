import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, type App } from 'vue';
import type { WordEntry } from '~/types';
import type { PracticeMessage } from '~/types/practice';
import FilteredPractice from './FilteredPractice.vue';

const word = (id: string, url: string, timestamp = 1): WordEntry => ({
  id, word: 'apple', count: 0, updatedAt: Date.now(), createdAt: 1,
  history: [{ timestamp, url, context: 'private context', definition: { word: 'apple', phonetics: [], meanings: [] } }],
});
const words = [word('one', 'https://example.test/private'), word('two', 'https://other.test/', Date.now())];
const create = vi.fn(), commands: PracticeMessage[] = [];
let app: App, root: HTMLElement;
let view: { owner: string; scope: string; revision: number; session: null | { id: string; completed: boolean } };
beforeEach(() => {
  sessionStorage.clear();
  commands.length = 0;
  create.mockReset();
  view = { owner: 'anonymous', scope: 'boot:1', revision: 1, session: null };
  vi.stubGlobal('browser', { tabs: { create }, runtime: {
    getURL: (path: string) => 'chrome-extension://fixture' + path,
    async sendMessage(m: PracticeMessage) {
      if (m.type === 'PRACTICE_GET') return { success: true, data: structuredClone(view) };
      commands.push(m);
      return { success: true, data: { ...view, session: { id: 'new' } } };
    },
  } });
  root = document.createElement('div');
  document.body.append(root);
  app = createApp(FilteredPractice, { words, owner: 'anonymous' });
  app.mount(root);
});
afterEach(() => { app.unmount(); root.remove(); vi.unstubAllGlobals(); sessionStorage.clear(); });
async function click(label: string) {
  const button = [...root.querySelectorAll('button')].find(b => b.textContent === label);
  expect(button, label).toBeDefined();
  button!.click();
  await vi.waitFor(() => expect(root.textContent).not.toMatch(/正在读取|正在启动/));
  await nextTick();
}
async function choose(value: string) {
  const select = root.querySelector('select')!;
  select.value = value;
  select.dispatchEvent(new Event('change'));
  await nextTick();
}

it.each([['site', ['one']], ['today', ['two']], ['all', ['one', 'two']]] as const)('starts only entries in %s', async (scope, expected) => {
  await click('筛选练习');
  expect(root.querySelector('dialog')!.open).toBe(true);
  await choose(scope);
  expect(root.textContent).not.toContain('/private');
  await click('开始练习');
  await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(commands).toHaveLength(1);
  const request = commands[0];
  if (request.type !== 'PRACTICE_COMMAND' || request.action.kind !== 'start') throw new Error('expected start');
  expect(request.action.entryIds!.sort()).toEqual(expected);
  expect(request.action).toMatchObject({ mode: 'copy', replace: false });
  expect(JSON.stringify(request)).not.toMatch(/apple|private|example.test/);
  expect(create).toHaveBeenCalledWith({ url: 'chrome-extension://fixture/practice.html#filtered=new' });
});
it('keeps unfinished progress on cancellation and asks again before replacing', async () => {
  view.session = { id: 'previous', completed: false };
  await click('筛选练习'); await click('开始练习');
  expect(root.textContent).toContain('替换未完成');
  await click('取消');
  expect(commands).toHaveLength(0);
  await click('筛选练习'); await click('开始练习'); await click('替换并开始');
  await vi.waitFor(() => expect(commands).toHaveLength(1));
  expect(commands[0]).toMatchObject({ action: { kind: 'start', replace: true } });
});
it.each([{ scope: 'boot:3' }, { owner: 'account:other' }, { revision: 2 }])('refuses a stale replacement after %o changes', async update => {
  view.session = { id: 'previous', completed: false };
  await click('筛选练习'); await click('开始练习');
  Object.assign(view, update);
  await click('替换并开始');
  await vi.waitFor(() => expect(root.textContent).toContain('重新筛选'));
  expect(commands).toHaveLength(0);
  expect(create).not.toHaveBeenCalled();
});
it('refuses a stale list even before opening the dialog', async () => {
  view.owner = 'account:other';
  await click('筛选练习');
  await vi.waitFor(() => expect(root.textContent).toContain('重新筛选'));
  expect(root.querySelector('select')).toBeNull();
  expect(commands).toHaveLength(0);
});
it('directs a failed tab launch to the saved round without starting another one', async () => {
  create.mockRejectedValueOnce(new Error('tabs unavailable'));
  await click('筛选练习'); await click('开始练习');
  await vi.waitFor(() => expect(root.textContent).toContain('练习已保存'));
  expect(commands).toHaveLength(1);
  expect(root.textContent).not.toContain('开始练习');
});

function mountArticle(entries: WordEntry[]) {
  app.unmount();
  app = createApp({ render: () => h(FilteredPractice, { words: entries, owner: 'anonymous' }, {
    default: ({ openPage }: { openPage: (article: { url: string; entryId: string; eventId: string }) => void }) =>
      h('button', { onClick: () => openPage({ url: 'https://example.test/private?story=7', entryId: 'one', eventId: 'ev' }) }, '只练这篇'),
  }) });
  app.mount(root);
}

it('keeps article data in the popup, supports recall and confirms replacement', async () => {
  view.session = { id: 'previous', completed: false };
  const page = 'https://example.test/private?story=7';
  mountArticle([word('one', page), word('two', page + '#rm-video=1&t=5.12'), word('three', page + '0')]);
  await click('只练这篇');
  await vi.waitFor(() => expect(root.textContent).toContain('2 个可练习的词'));
  expect(root.textContent).not.toMatch(/private|story/);
  expect(root.querySelector('select')).toBeNull();
  root.querySelector<HTMLInputElement>('input[value="recall"]')!.click();
  await click('开始练习');
  expect(root.textContent).toContain('替换未完成');
  await click('替换并开始');
  await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(commands).toHaveLength(1);
  const request = commands[0];
  if (request.type !== 'PRACTICE_COMMAND' || request.action.kind !== 'start') throw new Error('expected start');
  expect(request.action.entryIds!.sort()).toEqual(['one', 'two']);
  expect(request.action).toMatchObject({ mode: 'recall', replace: true, article: { entryId: 'one', eventId: 'ev' } });
  expect(JSON.stringify(request)).not.toMatch(/apple|example|private|story|video/);
  expect(create).toHaveBeenCalledWith({ url: 'chrome-extension://fixture/practice.html#filtered=new' });
});

it('blocks an empty page instead of starting a vocabulary-wide round', async () => {
  mountArticle(words);
  await click('只练这篇');
  await vi.waitFor(() => expect(root.textContent).toContain('当前范围内没有可练习的单词'));
  expect(root.querySelector<HTMLButtonElement>('footer .rm-primary')!.disabled).toBe(true);
  expect(commands).toHaveLength(0);
});

it('rejects article selection after switching away and back to the same owner', async () => {
  const entry = word('one', 'https://example.test/private?story=7');
  entry.study = { scope: 'boot:0', events: ['e'], linked: [], senses: {} };
  mountArticle([entry]);
  await click('只练这篇');
  await vi.waitFor(() => expect(root.textContent).toContain('重新筛选'));
  expect(commands).toHaveLength(0);
});
