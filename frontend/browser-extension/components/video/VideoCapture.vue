<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { NavArrowLeft } from '@iconoir/vue';
import type { BackgroundResponse } from '~/types';
import { cueWords, readVideo, type VideoSnapshot } from '~/services/video-cues';

const emit = defineEmits<{ saved: [] }>();
const opener = ref<HTMLButtonElement>();
const dialog = ref<HTMLDialogElement>();
const snapshot = ref<VideoSnapshot>();
const index = ref(0);
const word = ref('');
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const saved = ref(new Set<string>());
const cue = computed(() => snapshot.value?.cues[index.value]);
const words = computed(() => cueWords(cue.value?.sentence ?? ''));
const key = computed(() => index.value + ':' + word.value);
let revision = 0;

function time(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(Math.floor(seconds % 60));
}

function choose(i: number) {
  index.value = i;
  word.value = '';
  error.value = '';
}

async function refresh() {
  if (loading.value || saving.value) return;
  const request = ++revision;
  loading.value = true;
  snapshot.value = undefined;
  saved.value.clear();
  choose(0);
  try {
    const next = await readVideo();
    if (revision === request) snapshot.value = next;
  } catch (cause) {
    if (revision === request) error.value = cause instanceof Error ? cause.message : '读取字幕失败，请重试。';
  } finally {
    if (revision === request) loading.value = false;
  }
}

function open() {
  dialog.value?.showModal();
  void refresh();
}

function close() {
  revision++;
  dialog.value?.close();
  loading.value = false;
  snapshot.value = undefined;
  opener.value?.focus();
}
onUnmounted(() => { revision++; });

async function save() {
  if (!cue.value || !snapshot.value || !word.value || saving.value || saved.value.has(key.value)) return;
  const request = revision;
  saving.value = true;
  error.value = '';
  try {
    const { page, tabId } = snapshot.value;
    const reply: BackgroundResponse<unknown> | undefined = await browser.runtime.sendMessage({
      type: 'VIDEO_SAVE', tabId, page, cue: { ...cue.value }, word: word.value,
    });
    if (!reply) throw new Error('未收到保存结果，请先检查词库。');
    if (!reply.success) throw new Error(reply.error);
    if (revision === request) saved.value.add(key.value);
    emit('saved');
  } catch (cause) {
    if (revision === request) error.value = cause instanceof Error ? cause.message : '保存失败，请重试。';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <button ref="opener" class="video-open" lang="zh-Hans" aria-haspopup="dialog" :disabled="saving" @click="open">字幕取词</button>
  <dialog ref="dialog" class="video-dialog" lang="zh-Hans" aria-labelledby="video-title"
    @keydown.esc.stop.prevent="close" @cancel.prevent="close">
    <header class="rm-header">
      <button class="rm-icon-btn" aria-label="返回词库" @click="close"><NavArrowLeft width="22" height="22" /></button>
      <h2 id="video-title" class="rm-brand">字幕取词</h2>
      <button class="rm-button rm-secondary" :disabled="loading || saving" @click="refresh">重新读取</button>
    </header>
    <main>
      <p v-if="loading" role="status">正在读取当前网页的字幕…</p>
      <template v-else-if="cue">
        <p>选择播放位置附近的字幕</p>
        <div class="cues">
          <button v-for="(item, i) in snapshot?.cues" :key="i" :aria-pressed="index === i" :disabled="saving" @click="choose(i)">
            <span>视频 {{ item.video + 1 }} · {{ time(item.seconds) }}</span>
            <bdi>{{ item.sentence }}</bdi>
          </button>
        </div>
        <p>点击一个英文单词</p>
        <div class="words">
          <button v-for="token in words" :key="token" :aria-pressed="word === token" :disabled="saving"
            @click="word = token; error = ''">{{ token }}</button>
        </div>
      </template>
      <p v-else-if="!error" role="status">没有可读取的英文字幕。请在网页播放器中开启英文字幕后重新读取。仅支持当前页面可访问的 HTML5 字幕轨道。</p>
    </main>
    <footer v-if="cue || error">
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="cue">
        <p v-if="saved.has(key)" role="status">已保存「{{ word }}」。在单词记录中打开来源链接，可跳回 {{ time(cue.seconds) }}。</p>
        <p v-else>保存时会查询该词的释义，并将字幕原句和带时间点的网页链接记入词库。</p>
        <button class="rm-button rm-primary" :disabled="!word || saving || saved.has(key)" @click="save">
          {{ saving ? '正在查询并保存…' : saved.has(key) ? '已保存' : '保存单词' }}
        </button>
      </template>
    </footer>
  </dialog>
</template>

<style scoped>
:global(.vocabulary-counter:has(.video-dialog[open])) { min-height: 480px; }
button.video-open {
  flex-shrink: 0; padding: 6px 8px; border: 0; border-radius: 6px; white-space: nowrap;
  background: var(--rm-primary-soft); color: var(--rm-primary); font-size: 13px;
}
.video-dialog {
  position: fixed; inset: 0; margin: 0; padding: 0; width: 100%; height: 100%; max-width: none;
  max-height: none; border: 0; background: var(--rm-bg); color: var(--rm-text); text-align: left;
}
.video-dialog[open] { display: flex; flex-direction: column; }
.video-dialog::backdrop { background: var(--rm-bg); }
.video-dialog .rm-header { padding: 10px 12px; }
.video-dialog h2.rm-brand { flex: 1; font: 600 17px var(--rm-font); }
main { flex: 1; overflow: auto; padding: 16px 20px; }
p { font-size: 13px; color: var(--rm-muted); overflow-wrap: anywhere; }
.cues, .words { display: flex; gap: 6px; margin: 8px 0 16px; }
.cues { flex-direction: column; max-height: 36vh; overflow: auto; padding: 4px; }
.words { flex-wrap: wrap; }
main button {
  padding: 7px 10px; border: 1px solid var(--rm-border); border-radius: 8px;
  background: var(--rm-surface); text-align: left; overflow-wrap: anywhere; max-width: 100%;
}
main button:hover, button.video-open:hover { border-color: var(--rm-primary); background: var(--rm-soft); }
main button[aria-pressed=true] { border-color: var(--rm-primary); background: var(--rm-primary-soft); }
.cues span { display: block; color: var(--rm-primary); font-size: 12px; font-variant-numeric: tabular-nums; }
footer { padding: 12px 20px 16px; border-top: 1px solid var(--rm-border); max-height: 40vh; overflow: auto; }
footer button { width: 100%; margin-top: 10px; }
[role=alert] { color: var(--rm-error); }
</style>
