import { createApp, h, nextTick } from 'vue';
import { IconoirProvider } from '@iconoir/vue';
import { expect, it } from 'vitest';
import type { WordEntry } from '~/types';
import AnkiExport from './AnkiExport.vue';

it('steps through the selected cards and handles deselection and reopening', async () => {
  const words = ['one', 'two', 'three'].map((word): WordEntry => ({
    word, id: word, history: [], createdAt: 1, updatedAt: 1, count: 1,
  }));
  const root = document.createElement('div');
  document.body.append(root);
  const app = createApp({ render: () => h(IconoirProvider, { iconProps: { color: 'currentColor' } },
    () => h(AnkiExport, { words })) });
  app.mount(root);
  const click = async (selector: string) => {
    root.querySelector<HTMLElement>(selector)!.click();
    await nextTick();
  };
  const preview = () => root.querySelector('.preview strong')?.textContent;
  try {
    await click('button');
    expect(preview()).toBe('one');
    await click('[aria-label="下一张"]');
    expect(preview()).toBe('two');
    await click('[aria-label="上一张"]');
    expect(preview()).toBe('one');
    await click('[aria-label="下一张"]');
    await click('[aria-label="下一张"]');
    expect(root.querySelector<HTMLButtonElement>('[aria-label="下一张"]')?.disabled).toBe(true);
    await click('.choices label:last-child input');
    expect(preview()).toBe('two');
    expect(root.querySelector('.row .rm-text-action')?.textContent?.trim()).toBe('全选');
    await click('.row .rm-text-action');
    expect(root.querySelector('.row .rm-text-action')?.textContent?.trim()).toBe('取消全选');
    await click('.row .rm-text-action');
    expect(preview()).toBeUndefined();
    expect(root.querySelector<HTMLButtonElement>('dialog > .rm-button')?.disabled).toBe(true);
    await click('.row .rm-text-action');
    await click('[aria-label="下一张"]');
    await click('[aria-label="返回词库"]');
    await click('button');
    expect(preview()).toBe('one');
  } finally {
    app.unmount();
    root.remove();
  }
});
