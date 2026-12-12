import { isEnglishWord } from './word-utils';
import { coordinateSpace } from './popup-position';
import type { SiteAccess } from './site-settings';

const excluded = [
  'input', 'textarea', 'select', 'button', 'script', 'style', 'noscript', 'template', 'svg', 'canvas',
  'pre', 'code', '[hidden]', '[inert]', '[aria-hidden="true"]', '[role~="textbox"]', '[role~="searchbox"]',
  '[contenteditable]:not([contenteditable="false" i])', '#vocab-counter-popup-root',
].join(',');
const maxWords = 100;
const chunk = 8192;
const maxLength = 500;
type Hit = { node: Text; offset: number };
type Hits = Map<string, Hit>;

// No vocabulary-derived regex. Include neighbouring characters at chunk boundaries
// so a long token, apostrophe or Unicode neighbour cannot produce a partial hit.
function* scan(root: Node, words: Set<string>, hits: Hits, full: boolean) {
  if (!document.body?.contains(root) || document.designMode?.toLowerCase() === 'on') return;
  const element = root instanceof Element ? root : root.parentElement;
  if (!element || element.closest(excluded)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: node => node instanceof Element && node.matches(excluded)
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let node: Node | null = root; node; node = walker.nextNode()) {
    yield;
    if (!(node instanceof Text)) continue;
    const text = node.data;
    for (let start = 0; start < text.length; start += chunk) {
      if (start) yield;
      const from = Math.max(0, start - 2);
      const slice = text.slice(from, start + chunk + maxLength + 2);
      for (const match of slice.matchAll(/[\p{L}\p{M}\p{N}'’_-]+/gu)) {
        const offset = from + match.index;
        if (offset < start || offset >= start + chunk || match[0].length > maxLength) continue;
        const word = match[0].toLowerCase();
        if (!words.has(word)) continue;
        const old = hits.get(word);
        if (old && (old.node === node ? old.offset <= offset :
          !(node.compareDocumentPosition(old.node) & Node.DOCUMENT_POSITION_FOLLOWING))) continue;
        if (node.parentElement?.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) break;
        hits.set(word, { node, offset });
        if (hits.size >= maxWords || (full && hits.size === words.size)) return;
      }
    }
  }
}

// CSS.highlights is enumerable by the host page. Keep all geometry in a closed
// shadow tree instead. The host itself is the same even with zero matches.
function createOverlay() {
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = [
    ':host { all: initial !important; position: fixed !important; inset: 0 !important; display: block !important;',
    'pointer-events: none !important; overflow: hidden !important; z-index: 2147483645 !important; }',
    'i { position: absolute; background: rgba(243, 185, 51, .26); box-shadow: inset 0 -2px #d59c39; border-radius: 2px; }',
  ].join(' ');
  const layer = document.createElement('div');
  shadow.append(style, layer);
  document.documentElement.append(host);

  function paint(hits: Hits) {
    const space = coordinateSpace(host);
    const marks = document.createDocumentFragment();
    const range = document.createRange();
    for (const [word, { node, offset }] of hits) {
      if (!node.isConnected || node.data.slice(offset, offset + word.length).toLowerCase() !== word ||
        node.parentElement?.closest(excluded) || document.designMode?.toLowerCase() === 'on') continue;
      range.setStart(node, offset);
      range.setEnd(node, offset + word.length);
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height || rect.right <= 0 || rect.bottom <= 0 ||
          rect.left >= innerWidth || rect.top >= innerHeight) continue;
        const front = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (front && !front.contains(node)) continue;
        const mark = document.createElement('i');
        Object.assign(mark.style, {
          left: (rect.left - space.left) / space.scaleX + 'px', top: (rect.top - space.top) / space.scaleY + 'px',
          width: rect.width / space.scaleX + 'px', height: rect.height / space.scaleY + 'px',
        });
        marks.append(mark);
      }
    }
    layer.replaceChildren(marks);
  }
  return { paint, remove: () => host.remove(), clear: () => layer.replaceChildren() };
}

function observe(words: Set<string>, paint: (hits: Hits) => void) {
  let hits: Hits = new Map();
  let frame = 0, timer = 0;
  let needsPaint = false;
  const dirty = new Set<Node>();
  let scanning: Generator | undefined;
  const queueFrame = () => { if (!frame) frame = requestAnimationFrame(run); };
  const draw = () => { needsPaint = true; queueFrame(); };
  function run() {
    frame = 0;
    const before = hits.size;
    if (scanning) {
      const until = performance.now() + 4;
      for (let i = 0; i < 300 && performance.now() < until; i++) {
        if (scanning.next().done) { scanning = undefined; break; }
      }
      if (scanning) queueFrame();
    }
    if (needsPaint || before !== hits.size || !scanning) paint(hits);
    needsPaint = false;
  }

  function update() {
    timer = 0;
    if (scanning) { schedule(); return; }
    const roots = [...dirty];
    dirty.clear();
    // Recover the next occurrence when a winning node disappears, changes or
    // becomes editable. Pure insertions only require visiting the new subtrees.
    const full = hits.size >= maxWords || roots.includes(document.body) ||
      [...hits.values()].some(hit => !hit.node.isConnected || roots.some(root => root.contains(hit.node)));
    if (full) hits = new Map();
    scanning = (function* () {
      for (const root of full ? [document.body] : roots) {
        if (root) yield* scan(root, words, hits, full);
        if (hits.size >= maxWords) break;
      }
    })();
    draw();
  }
  function schedule() {
    if (!timer) timer = window.setTimeout(update, 120);
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type !== 'childList') dirty.add(record.target);
      else for (const node of record.addedNodes) dirty.add(node);
      if (dirty.size > 100 || (scanning && record.removedNodes.length)) {
        dirty.clear();
        dirty.add(document.body);
        break;
      }
    }
    schedule();
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['hidden', 'aria-hidden', 'inert', 'role', 'contenteditable', 'class', 'style', 'open'] });
  const resize = new ResizeObserver(draw);
  resize.observe(document.documentElement);
  window.addEventListener('resize', draw);
  window.addEventListener('scroll', draw, true);
  dirty.add(document.body);
  update();
  return () => {
    observer.disconnect();
    resize.disconnect();
    window.removeEventListener('resize', draw);
    window.removeEventListener('scroll', draw, true);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

export function reviewHighlights() {
  let hostname: string | null = null;
  let version = 0;
  let overlay: ReturnType<typeof createOverlay> | undefined;
  let stop: (() => void) | undefined;
  function clear() {
    version++;
    stop?.();
    stop = undefined;
    overlay?.clear();
  }
  async function refresh() {
    clear();
    if (!hostname || document.hidden) return;
    const request = version;
    try {
      const reply = await browser.runtime.sendMessage({ type: 'SITE_DUE_WORDS', hostname });
      if (request !== version || !overlay || !reply?.success || !Array.isArray(reply.data)) return;
      const words = new Set<string>();
      for (const word of reply.data) {
        if (typeof word === 'string' && word.length <= maxLength && isEnglishWord(word)) words.add(word.trim().toLowerCase());
      }
      if (words.size) stop = observe(words, overlay.paint);
    } catch { /* A failed or invalidated read must leave no old owner's highlights. */ }
  }
  function dispose() {
    clear();
    hostname = null;
    overlay?.remove();
    overlay = undefined;
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('pagehide', clear);
    window.removeEventListener('pageshow', restore);
  }
  function restore(event: PageTransitionEvent) { if (event.persisted) void refresh(); }
  function setAccess(access: SiteAccess) {
    const next = access.enabled && access.highlight && window === window.top ? access.hostname : null;
    if (next === hostname) return;
    dispose();
    if (!next) return;
    hostname = next;
    overlay = createOverlay();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    void refresh();
  }
  return { setAccess, refresh, dispose };
}
