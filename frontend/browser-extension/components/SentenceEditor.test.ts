import { createApp, h, nextTick, reactive, type App } from 'vue';
import { afterEach, expect, it, vi } from 'vitest';
import SentenceEditor from './SentenceEditor.vue';

let app: App, root: HTMLElement, input: HTMLTextAreaElement;
const save = vi.fn(), close = vi.fn();
const original = 'Intro. Please charge the battery. Next.';
function mount(copy?: string) {
  const sentences = reactive<Record<string, string>>(copy ? { one: copy } : {});
  root = document.createElement('div');
  document.body.append(root);
  app = createApp({ render: () => h(SentenceEditor, {
    word: 'charge', event: 'one', original, sentences, onSave: save, onClose: close,
  }) });
  app.mount(root);
  input = root.querySelector('textarea')!;
  return sentences;
}
function button(text: string) {
  return [...root.querySelectorAll('button')].find(b => b.textContent?.trim() === text)!;
}
async function type(value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
  await nextTick();
}
afterEach(() => {
  app.unmount();
  root.remove();
  vi.clearAllMocks();
});

it('trims a selection, highlights only whole words, and treats HTML as text', async () => {
  mount();
  expect(button('保存例句').disabled).toBe(true);
  input.setSelectionRange(7, 33);
  input.dispatchEvent(new Event('select'));
  await nextTick();
  button('只保留选中部分').click();
  await nextTick();
  expect(input.value).toBe('Please charge the battery.');
  expect(root.querySelector('.masked')?.textContent).toBe('Please ____ the battery.');
  await type('They recharge daily.');
  expect(button('保存例句').disabled).toBe(true);
  await type('<img src=x> Charge or CHARGE. No recharge.');
  expect(root.querySelector('img')).toBeNull();
  expect(root.querySelectorAll('mark')).toHaveLength(2);
  expect(root.querySelector('.masked')?.textContent).toBe('<img src=x> ____ or ____. No recharge.');
  button('取消').click();
  expect(close).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
});

it('blocks duplicate submissions, keeps the draft on failure and closes after success', async () => {
  mount();
  const sentence = 'We charge it.';
  await type(sentence);
  button('保存例句').click();
  button('保存例句').click();
  expect(save).toHaveBeenCalledOnce();
  expect(save.mock.calls[0][0]).toEqual({ kind: 'sentence', event: 'one', previous: null, sentence });
  save.mock.calls[0][1]('Storage unavailable');
  await nextTick();
  expect(root.querySelector('[role=alert]')?.textContent).toBe('Storage unavailable');
  expect(input.value).toBe(sentence);
  expect(close).not.toHaveBeenCalled();
  button('保存例句').click();
  save.mock.calls[1][1]('');
  expect(close).toHaveBeenCalledOnce();
});

it('requires confirmation to restore the original and sends the previous copy for conflict checks', async () => {
  const previous = 'We charge it.';
  mount(previous);
  button('恢复原句').click();
  await nextTick();
  expect(input.value).toBe(original);
  expect(save).not.toHaveBeenCalled();
  button('确认恢复').click();
  expect(save.mock.calls[0][0]).toEqual({ kind: 'sentence', event: 'one', previous, sentence: null });
});

it('keeps an unsaved draft from overwriting a newer edit in a second window', async () => {
  const sentences = mount();
  await type('My charge example.');
  sentences.one = 'Another charge example.';
  await nextTick();
  expect(input.value).toBe('My charge example.');
  expect(button('保存例句').disabled).toBe(true);
  expect(root.textContent).toContain('其他窗口');
});
