import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, nextTick, type App } from 'vue';
import { getReview, answerReview, watchReview } from '~/services/review-client';
import type { ReviewCard, ReviewView } from '~/types/review';
import TodayReview from './TodayReview.vue';

vi.mock('~/services/review-client', () => ({
  getReview: vi.fn(), answerReview: vi.fn(), watchReview: vi.fn(),
}));

const due: ReviewCard = {
  entryId: 'one', version: 3, word: 'charge', isNew: false, meaning: '当前词义',
  examples: [
    { sentence: 'They charge a fee. Charge twice?', masked: 'They ____ a fee. ____ twice?',
      meaning: '收费', currentMeaning: false, url: 'https://charge.test/pay' },
    { sentence: '<img src=x> Please charge the battery.', masked: '<img src=x> Please ____ the battery.',
      meaning: '充电', currentMeaning: false, url: 'http://battery.test/manual' },
  ],
};
const initial: ReviewView = { scope: 'local', dueCount: 1, newCount: 2, card: due };
const fresh: ReviewView = { scope: 'local', dueCount: 0, newCount: 2,
  card: { ...due, entryId: 'two', word: 'orbit', isNew: true, version: 0, examples: [], meaning: '轨道' } };
const done: ReviewView = { scope: 'local', dueCount: 0, newCount: 0, nextDueAt: Date.UTC(2027, 3, 2, 16) };
let root: HTMLElement, app: App, dialog: HTMLDialogElement;
let changed: () => void;
const stop = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(watchReview).mockImplementation(callback => { changed = callback; return stop; });
  vi.mocked(getReview).mockResolvedValue(initial);
  vi.mocked(answerReview).mockResolvedValue(done);
  root = document.createElement('div');
  document.body.append(root);
  app = createApp(TodayReview);
});
afterEach(() => {
  app.unmount();
  root.remove();
  expect(stop).toHaveBeenCalledOnce();
});

async function settle() {
  await Promise.resolve();
  await nextTick();
  await nextTick();
}
async function mount() {
  app.mount(root);
  dialog = root.querySelector('dialog')!;
  await settle();
}
function button(label: string) {
  const match = [...root.querySelectorAll('button')].find(item =>
    item.textContent?.trim().startsWith(label) || item.getAttribute('aria-label') === label);
  expect(match, label).toBeDefined();
  return match!;
}
async function click(label: string) {
  button(label).click();
  await settle();
}
async function update(view: ReviewView) {
  vi.mocked(getReview).mockResolvedValue(view);
  changed();
  await settle();
}

it('opens word recall, hides the answer, and restores focus on Escape or back without grading', async () => {
  await mount();
  expect(root.textContent).toContain('到期 1 · 可学新词 2');
  await click('今日复习');
  expect(dialog.open).toBe(true);
  expect(dialog.contains(document.activeElement)).toBe(true);
  expect(dialog.textContent).toContain('charge');
  expect(dialog.textContent).not.toMatch(/收费|fee|记得|学习新词/);
  await click('揭晓答案');
  expect(dialog.textContent).toContain('保存时的词典释义');
  expect(dialog.textContent).toContain('收费');
  expect(dialog.textContent).not.toMatch(/充电|当前词义/);
  expect([...dialog.querySelectorAll('mark')].map(mark => mark.textContent)).toEqual(['charge', 'Charge']);
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(button('今日复习'));
  await click('今日复习');
  expect(dialog.textContent).not.toContain('收费');
  await click('返回词库');
  expect(dialog.open).toBe(false);
  expect(answerReview).not.toHaveBeenCalled();
});

it('keeps cloze answers out of the DOM until reveal and switches sentence, source and meaning together', async () => {
  await mount();
  await click('原句填空');
  expect(dialog.textContent).toContain('They ____ a fee. ____ twice?');
  expect(dialog.innerHTML).not.toMatch(/charge|收费|充电|当前词义|battery|换一句|href/i);
  await click('揭晓答案');
  const link = dialog.querySelector('a')!;
  expect(link.href).toBe('https://charge.test/pay');
  expect(link.rel).toBe('noopener noreferrer');
  expect(link.target).toBe('_blank');
  await click('换一句');
  expect(dialog.querySelector('a')?.href).toBe('http://battery.test/manual');
  expect(dialog.querySelector('img')).toBeNull();
  expect(dialog.textContent).toContain('<img src=x> Please charge the battery.');
  expect(dialog.textContent).toContain('充电');
  expect(dialog.textContent).not.toContain('收费');
  await update({ ...structuredClone(initial), dueCount: 4 });
  expect(dialog.textContent).toContain('到期 4');
  expect(dialog.textContent).toContain('充电');
  await click('换一句');
  expect(dialog.textContent).toContain('收费');
  expect(answerReview).not.toHaveBeenCalled();
  await click('记得');
  expect(answerReview).toHaveBeenCalledExactlyOnceWith({ ...initial, dueCount: 4 }, 'remembered');
});

it.each(['javascript:alert(1)', 'data:text/html,x', 'file:///tmp/test', 'bad url'])(
  'omits unsafe sources such as %s and labels the fallback meaning', async url => {
    vi.mocked(getReview).mockResolvedValue({ ...initial, card: { ...due, examples: [
      { ...due.examples[0], url, currentMeaning: true, meaning: due.meaning },
    ] } });
    await mount();
    await click('今日复习');
    await click('揭晓答案');
    expect(dialog.querySelector('a')).toBeNull();
    expect(dialog.textContent).toContain('当前释义');
    expect(dialog.textContent).toContain('当前词义');
  },
);

it('offers new words only after due reviews, falls back to word recall and requires opt-in again on reopening', async () => {
  vi.mocked(answerReview).mockResolvedValueOnce(fresh);
  await mount();
  await click('原句填空');
  await click('揭晓答案');
  await click('忘了');
  expect(answerReview).toHaveBeenCalledExactlyOnceWith(initial, 'forgot');
  expect(dialog.textContent).not.toMatch(/orbit|轨道|揭晓答案/);
  await click('学习新词');
  expect(dialog.textContent).toContain('orbit');
  expect(dialog.textContent).not.toContain('轨道');
  await click('揭晓答案');
  expect(dialog.textContent).toContain('当前释义');
  expect(dialog.textContent).toContain('轨道');
  await click('返回词库');
  vi.mocked(getReview).mockResolvedValue(fresh);
  await click('今日复习');
  expect(dialog.textContent).not.toContain('orbit');
  await click('学习新词');
  await click('揭晓答案');
  await click('模糊');
  expect(answerReview).toHaveBeenLastCalledWith(fresh, 'fuzzy');
  expect(dialog.textContent).toContain('今日复习已完成');
  expect(dialog.textContent).toContain('下次复习');
  await click('完成');
  expect(dialog.open).toBe(false);
});

it('ignores double clicks and a delayed read that predates a grade', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  let read!: (view: ReviewView) => void, saved!: (view: ReviewView) => void;
  vi.mocked(getReview).mockReturnValueOnce(new Promise(resolve => { read = resolve; }));
  changed();
  vi.mocked(answerReview).mockReturnValueOnce(new Promise(resolve => { saved = resolve; }));
  button('记得').dispatchEvent(new MouseEvent('click', { detail: 2 }));
  expect(answerReview).not.toHaveBeenCalled();
  button('忘了').click();
  button('模糊').click();
  await settle();
  expect(answerReview).toHaveBeenCalledExactlyOnceWith(initial, 'forgot');
  expect(button('记得').disabled).toBe(true);
  saved(done);
  await settle();
  read(initial);
  await settle();
  expect(dialog.textContent).toContain('今日复习已完成');
});

const retryCard = { ...due, version: 4, examples: [...due.examples].reverse() };

it('offers a single optional retry after due words and keeps new words opt-in', async () => {
  vi.mocked(answerReview).mockResolvedValueOnce(fresh);
  await mount();
  await click('原句填空');
  await click('揭晓答案');
  await click('忘了');
  expect(dialog.querySelector('.round-summary')?.textContent).toContain('1忘了');
  expect(button('学习新词')).toBeDefined();
  vi.mocked(getReview).mockResolvedValueOnce({ ...fresh, retryCard }).mockResolvedValue(fresh);
  await click('再练 1 个词');
  expect(getReview).toHaveBeenLastCalledWith({ type: 'REVIEW_RETRY', entryId: 'one', scope: 'local', version: 4 });
  expect(dialog.textContent).toContain('Please ____ the battery.');
  expect(dialog.innerHTML).not.toMatch(/charge|充电|orbit|href/i);
  await click('揭晓答案');
  expect(dialog.textContent).toContain('充电');
  expect(dialog.textContent).not.toMatch(/忘了|模糊|记得/);
  await click('想起来了');
  expect(dialog.textContent).toContain('已重练 1 词，想起 1 词');
  expect(dialog.textContent).not.toMatch(/再练|队列已更新|orbit/);
  expect(answerReview).toHaveBeenCalledOnce();
  await click('学习新词');
  expect(dialog.textContent).toContain('orbit');
  await click('揭晓答案');
  await click('记得');
  expect(dialog.textContent).not.toContain('再练');
  expect(dialog.querySelector('.round-summary')?.textContent).toContain('1记得');
  await click('完成');
  vi.mocked(getReview).mockResolvedValue(done);
  await click('今日复习');
  expect(dialog.querySelector('.round-summary')).toBeNull();
  expect(dialog.textContent).not.toContain('重练');
});

it('skips a removed entry and never grades a retry, including when still forgotten', async () => {
  vi.mocked(answerReview).mockResolvedValueOnce(fresh);
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  await click('忘了');
  await click('学习新词');
  await click('揭晓答案');
  await click('模糊');
  vi.mocked(getReview).mockResolvedValueOnce(done)
    .mockResolvedValueOnce({ ...done, retryCard: { ...fresh.card!, isNew: false, version: 1 } })
    .mockResolvedValue(done);
  await click('再练 2 个词');
  expect(dialog.textContent).toContain('已跳过');
  expect(dialog.textContent).toContain('orbit');
  expect(dialog.textContent).not.toMatch(/charge|轨道/);
  await click('揭晓答案');
  await click('还没想起');
  expect(dialog.textContent).toContain('已重练 1 词，想起 0 词');
  expect(dialog.textContent).not.toContain('再练');
  expect(answerReview).toHaveBeenCalledTimes(2);
});

it('interrupts retries for due words and discards all round state on owner switch', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  await click('模糊');
  vi.mocked(getReview).mockResolvedValue({ ...done, retryCard });
  await click('再练');
  await click('揭晓答案');
  await update({ ...initial, card: { ...due, entryId: 'next', word: 'newlydue' } });
  expect(dialog.textContent).toContain('newlydue');
  expect(dialog.textContent).not.toContain('充电');
  await click('揭晓答案');
  await click('记得');
  vi.mocked(getReview).mockResolvedValue({ ...done, retryCard });
  await click('再练');
  await update({ ...done, scope: 'other' });
  expect(dialog.open).toBe(false);
  await click('今日复习');
  expect(dialog.textContent).not.toMatch(/再练|charge|忘了/);
});

it('ignores late retry reads after returning to the vocabulary list', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  await click('忘了');
  let finish!: (view: ReviewView) => void;
  vi.mocked(getReview).mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValue(done);
  await click('再练');
  await click('返回词库');
  finish({ ...done, retryCard });
  await settle();
  await click('今日复习');
  expect(dialog.textContent).not.toMatch(/再练|charge|忘了/);
});

it('discards a previous owner’s late answer and resets new-word consent on scope changes', async () => {
  vi.mocked(getReview).mockResolvedValue(fresh);
  await mount();
  await click('今日复习');
  await click('学习新词');
  await click('揭晓答案');
  let finish!: (view: ReviewView) => void;
  vi.mocked(answerReview).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await click('模糊');
  await update({ ...fresh, scope: 'other', newCount: 5 });
  expect(dialog.open).toBe(false);
  finish(done);
  await settle();
  expect(root.textContent).toContain('可学新词 5');
  await click('今日复习');
  expect(dialog.textContent).not.toContain('orbit');
  expect(button('学习新词')).toBeDefined();
});

it('hides a changed card on a new version or changed content and ignores a stale read failure', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  let reject!: () => void;
  vi.mocked(getReview).mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
  changed();
  const revised = { ...initial, card: { ...due, version: 4 } };
  await update(revised);
  reject();
  await settle();
  expect(dialog.textContent).toContain('复习队列已更新');
  expect(dialog.textContent).not.toContain('收费');
  await click('揭晓答案');
  await update({ ...revised, card: { ...revised.card, examples: [due.examples[1]] } });
  expect(dialog.textContent).not.toContain('充电');
  await click('揭晓答案');
  expect(dialog.textContent).toContain('充电');
});

it('locks the old card until a lost answer has been reconciled, even if another refresh arrives', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  let finish!: (view: ReviewView) => void;
  vi.mocked(answerReview).mockRejectedValueOnce(new Error('lost reply'));
  vi.mocked(getReview).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await click('忘了');
  expect(dialog.textContent).toContain('未能确认评分');
  expect(dialog.textContent).not.toMatch(/charge|记得|揭晓答案/);
  await update(done);
  finish(initial);
  await settle();
  expect(dialog.textContent).toContain('今日复习已完成');
  expect(dialog.textContent).not.toContain('再练');
  expect(dialog.querySelector('.round-summary')).toBeNull();
  expect(answerReview).toHaveBeenCalledOnce();
});

it('refreshes after uncertain writes without retrying a grade and allows recovery after a read failure', async () => {
  await mount();
  await click('今日复习');
  await click('揭晓答案');
  vi.mocked(answerReview).mockRejectedValueOnce(new Error('stale version'));
  vi.mocked(getReview).mockRejectedValueOnce(new Error('offline'));
  await click('记得');
  expect(dialog.querySelector('[role="alert"]')).toBeTruthy();
  expect(dialog.textContent).not.toContain('收费');
  vi.mocked(getReview).mockResolvedValue({ ...initial, blocked: 'Sync paused' });
  await click('重新加载');
  expect(dialog.textContent).toContain('Sync paused');
  expect(dialog.textContent).not.toContain('charge');
  await update(done);
  expect(dialog.textContent).toContain('今日复习已完成');
  expect(answerReview).toHaveBeenCalledOnce();
});
