import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, nextTick, type App } from 'vue';
import VideoCapture from './VideoCapture.vue';

const query = vi.fn(), read = vi.fn(), save = vi.fn(), saved = vi.fn();
const page = 'https://watch.test/lesson';
const cues = [
  { video: 0, seconds: 64, sentence: 'Read this.' },
  { video: 1, seconds: 15.2, sentence: 'Keep going. <img src=x>' },
];
let root: HTMLElement, app: App;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('browser', { runtime: { sendMessage: save }, tabs: { query, sendMessage: read } });
  query.mockResolvedValue([{ id: 7, url: page }]);
  read.mockResolvedValue({ page, cues });
  save.mockResolvedValue({ success: true, data: null });
  root = document.createElement('div');
  document.body.append(root);
  app = createApp(VideoCapture, { onSaved: saved });
  app.mount(root);
});
afterEach(() => {
  app.unmount();
  root.remove();
  vi.unstubAllGlobals();
});

function button(text: string) {
  const result = Array.from(root.querySelectorAll('button')).find(el => el.textContent?.includes(text));
  expect(result, text).toBeDefined();
  return result!;
}
async function click(label: string) {
  button(label).click();
  await new Promise(resolve => setTimeout(resolve, 0));
  await nextTick();
}

it('opens on demand, renders text safely, chooses the right cue and saves exactly once', async () => {
  expect(query).not.toHaveBeenCalled();
  await click('字幕取词');
  const dialog = root.querySelector('dialog')!;
  expect(dialog.open).toBe(true);
  expect(dialog.textContent).toContain('<img src=x>');
  expect(dialog.querySelector('img')).toBeNull();
  expect(button('保存单词').disabled).toBe(true);
  await click('00:15');
  await click('keep');
  expect(save).not.toHaveBeenCalled();
  const submit = button('保存单词');
  submit.click();
  submit.click();
  await nextTick();
  await nextTick();
  expect(save).toHaveBeenCalledOnce();
  expect(save).toHaveBeenCalledWith({ type: 'VIDEO_SAVE', tabId: 7, page, cue: cues[1], word: 'keep' });
  expect(saved).toHaveBeenCalledOnce();
  expect(submit.disabled).toBe(true);
  expect(dialog.textContent).toContain('跳回 00:15');
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await nextTick();
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(button('字幕取词'));
  expect(dialog.textContent).not.toContain('Keep going.');
});

it('offers manual refresh and retries a failed save only on request', async () => {
  read.mockResolvedValueOnce({ page, cues: [] });
  await click('字幕取词');
  expect(root.textContent).toContain('没有可读取的英文字幕');
  await click('重新读取');
  await click('read');
  save.mockResolvedValueOnce({ success: false, error: 'Storage full' });
  await click('保存单词');
  expect(root.textContent).toContain('Storage full');
  expect(saved).not.toHaveBeenCalled();
  expect(save).toHaveBeenCalledOnce();
  await click('保存单词');
  expect(saved).toHaveBeenCalledOnce();
});

it('discards late reads after dismissal and keeps restricted pages disconnected', async () => {
  let resolve!: (value: unknown) => void;
  read.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  await click('字幕取词');
  root.querySelector('dialog')!.dispatchEvent(new Event('cancel'));
  query.mockResolvedValue([{ id: 7, url: 'chrome://extensions' }]);
  await click('字幕取词');
  resolve({ page, cues });
  await new Promise(done => setTimeout(done, 0));
  expect(read).toHaveBeenCalledOnce();
  expect(root.textContent).toContain('普通网页');
  expect(root.textContent).not.toContain('Keep going.');
});
