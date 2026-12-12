import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { reviewHighlights } from './review-highlights';

const grant = { hostname: 'example.test', enabled: true, highlight: true };
const send = vi.fn();
let highlights: ReturnType<typeof reviewHighlights>;
let host: Element;
let shadow: ShadowRoot;
const marks = () => [...shadow.querySelectorAll('i')].map(mark => mark.style.left);
const wait = async () => { await vi.advanceTimersByTimeAsync(250); };

beforeEach(() => {
  vi.useFakeTimers();
  send.mockReset().mockResolvedValue({ success: true, data: ['apple', 'BANANA', "can't", 're-do', '<tag>', 'private'] });
  vi.stubGlobal('browser', { runtime: { sendMessage: send } });
  const attach = Element.prototype.attachShadow;
  vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, options) {
    host = this;
    shadow = attach.call(this, options);
    return shadow;
  });
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    const left = Number(this.startContainer.parentElement?.id || 0) + this.startOffset;
    return [new DOMRect(left, 20, 10, 10)] as unknown as DOMRectList;
  });
  highlights = reviewHighlights();
});
afterEach(() => {
  highlights.dispose();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('paints the first whole occurrence only, without writing vocabulary, markup or metadata into the page', async () => {
  document.body.innerHTML = '<script>apple</script><div contenteditable>apple</div><div role="textbox">apple</div>' +
    '<textarea>apple</textarea><pre>apple</pre><code>apple</code><p hidden>apple</p><p style="display:none">apple</p>' +
    '<p>éapple apple_ apple2 apple’s apple-pie</p><p id="100">Apple apple BANANA banana can\'t re-do</p>';
  const original = document.body.innerHTML;
  highlights.setAccess(grant);
  await wait();
  expect(send).toHaveBeenCalledExactlyOnceWith({ type: 'SITE_DUE_WORDS', hostname: 'example.test' });
  expect(marks()).toEqual(['100px', '112px', '126px', '132px']);
  expect(document.body.innerHTML).toBe(original);
  expect(host.shadowRoot).toBeNull();
  expect(host.outerHTML).toBe('<div></div>');
  expect(shadow.textContent).not.toContain('apple');
  expect(document.documentElement.innerHTML).not.toContain('private');
});

it('updates on insert, removal, editing, and changed text without fetching vocabulary again', async () => {
  document.body.innerHTML = '<p id="100">apple</p><p id="200">apple</p>';
  highlights.setAccess(grant);
  await wait();
  expect(marks()).toEqual(['100px']);
  const first = document.createElement('p');
  first.id = '20';
  first.textContent = 'apple';
  document.body.prepend(first);
  await wait();
  expect(marks()).toEqual(['20px']);
  first.remove();
  await wait();
  expect(marks()).toEqual(['100px']);
  document.body.firstElementChild!.setAttribute('contenteditable', 'true');
  await wait();
  expect(marks()).toEqual(['200px']);
  (document.body.lastChild!.firstChild as Text).data = 'a banana';
  await wait();
  expect(marks()).toEqual(['202px']);
  expect(send).toHaveBeenCalledOnce();
});

it('clears immediately on owner changes and ignores superseded and disabled responses', async () => {
  document.body.innerHTML = '<p>apple banana</p>';
  highlights.setAccess({ ...grant, highlight: false });
  await highlights.refresh();
  expect(send).not.toHaveBeenCalled();
  highlights.setAccess(grant);
  await wait();
  expect(marks()).toHaveLength(2);
  const old = Promise.withResolvers<unknown>();
  send.mockReturnValueOnce(old.promise);
  const pending = highlights.refresh();
  expect(marks()).toHaveLength(0);
  send.mockResolvedValueOnce({ success: true, data: ['banana'] });
  await highlights.refresh();
  old.resolve({ success: true, data: ['apple'] });
  await pending;
  await wait();
  expect(marks()).toEqual(['6px']);
  const last = highlights.refresh();
  highlights.setAccess({ ...grant, enabled: false });
  await last;
  await wait();
  expect(host.isConnected).toBe(false);
  expect(marks()).toHaveLength(0);
});

it('yields while scanning long pages and handles tokens spanning chunk boundaries', async () => {
  const long = document.createElement('p');
  long.textContent = ' '.repeat(8190) + 'applepie';
  document.body.append(long);
  for (let i = 0; i < 1000; i++) document.body.append(document.createElement('br'));
  document.body.append('apple');
  highlights.setAccess(grant);
  await vi.advanceTimersByTimeAsync(17);
  expect(marks()).toEqual([]);
  await wait();
  expect(marks()).toEqual(['0px']);
  highlights.dispose();
  expect(host.isConnected).toBe(false);
});

it('repositions on nested scrolling, ignores obscured text and stops listening after teardown', async () => {
  document.body.innerHTML = '<section><p>apple</p></section>';
  highlights.setAccess(grant);
  await wait();
  expect(marks()).toEqual(['0px']);
  const front = vi.spyOn(document, 'elementFromPoint').mockReturnValue(document.createElement('aside'));
  document.querySelector('section')!.dispatchEvent(new Event('scroll'));
  await wait();
  expect(marks()).toEqual([]);
  highlights.dispose();
  front.mockClear();
  window.dispatchEvent(new Event('resize'));
  window.dispatchEvent(new Event('scroll'));
  await wait();
  expect(front).not.toHaveBeenCalled();
});

it('excludes design-mode documents, failed reads and invalid entries', async () => {
  document.body.innerHTML = '<p>apple</p>';
  const mode = document.designMode;
  try {
    document.designMode = 'on';
    highlights.setAccess(grant);
    await wait();
    expect(marks()).toHaveLength(0);
  } finally { document.designMode = mode; }
  send.mockResolvedValueOnce({ success: true, data: [null, { word: 'apple' }, '<apple>'] });
  await highlights.refresh();
  await wait();
  expect(marks()).toHaveLength(0);
  await highlights.refresh();
  await wait();
  expect(marks()).toHaveLength(1);
  send.mockRejectedValueOnce(new Error('unavailable'));
  await highlights.refresh();
  await wait();
  expect(marks()).toHaveLength(0);
});
