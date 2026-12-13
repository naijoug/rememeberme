<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NavArrowLeft, NavArrowRight } from '@iconoir/vue';
import { ankiFields, ankiFile, type ExportMatches } from '~/services/anki';
import type { WordEntry } from '~/types';

const props = defineProps<{ words: WordEntry[]; matches?: ExportMatches }>();
const dialog = ref<HTMLDialogElement>();
const visible = ref(false);
const selected = ref(new Set<string>());
const options = ref({ sentence: false, source: false });
const cards = computed(() => props.words.filter(word => word.id && selected.value.has(word.id)));
const position = ref(0);
const current = computed(() => cards.value[position.value]);
const hit = computed(() => current.value && props.matches?.get(current.value.id ?? current.value.word));
const preview = computed(() => current.value && ankiFields(current.value, options.value, props.matches));
watch(cards, list => { position.value = Math.max(0, Math.min(position.value, list.length - 1)); });
const error = ref('');
function selectAll() {
  selected.value = new Set(props.words.flatMap(word => word.id ? [word.id] : []));
}
function open() {
  visible.value = true;
  position.value = 0;
  selectAll();
  options.value = { sentence: false, source: false };
  error.value = '';
  dialog.value?.showModal();
}
watch(() => props.words, () => dialog.value?.close());
function download() {
  if (!cards.value.length) return;
  try {
    const blob = new Blob([ankiFile(cards.value, options.value, props.matches)], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'remember-me-anki.txt';
    try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
    dialog.value?.close();
  } catch { error.value = '生成文件失败，请重试。'; }
}
</script>
<template>
  <button class="rm-text-action" :disabled="!words.length" aria-haspopup="dialog" @click="open">导出 Anki</button>
  <dialog ref="dialog" class="anki" aria-labelledby="anki-title" @close="visible = false">
    <template v-if="visible">
    <header class="rm-header">
      <button class="rm-icon-btn" aria-label="返回词库" @click="dialog?.close()"><NavArrowLeft width="21" /></button>
      <h2 id="anki-title" class="rm-brand">导出 Anki</h2>
    </header>
    <div class="options">
      <div class="row">
        <strong>已选 {{ cards.length }} / {{ words.length }}</strong>
        <button class="rm-text-action" @click="cards.length === words.length ? selected.clear() : selectAll()">
          {{ cards.length === words.length ? '取消全选' : '全选' }}
        </button>
      </div>
      <div class="choices">
        <label v-for="word in words" :key="word.id">
          <input type="checkbox" v-model="selected" :value="word.id" />{{ word.word }}
        </label>
      </div>
      <div class="row">
        <label><input type="checkbox" v-model="options.sentence" />包含原句</label>
        <label><input type="checkbox" v-model="options.source" />包含来源网址</label>
      </div>
      <p v-if="options.source || options.sentence">文件可能包含私人阅读内容，请检查后再分享。</p>
      <div v-if="preview" class="preview" aria-live="polite">
        <div class="preview-nav">
          <span>预览 {{ position + 1 }} / {{ cards.length }}<template v-if="hit"> · 命中记录 #{{ hit.index + 1 }}</template></span>
          <template v-if="cards.length > 1">
            <button class="rm-icon-btn" aria-label="上一张" :disabled="!position" @click="position--"><NavArrowLeft width="18" /></button>
            <button class="rm-icon-btn" aria-label="下一张" :disabled="position + 1 >= cards.length" @click="position++"><NavArrowRight width="18" /></button>
          </template>
        </div>
        <strong>{{ preview[0] }}</strong>
        <p>{{ preview[1] || '背面为空' }}</p>
      </div>
      <p v-else>请选择要导出的词条。</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <button class="rm-button rm-primary" :disabled="!cards.length" @click="download">下载 {{ cards.length }} 张词卡</button>
    </template>
  </dialog>
</template>

<style scoped>
.anki { position: fixed; inset: 0; border: 0; margin: 0; padding: 0; width: 100%; height: 100%; max-width: none; max-height: none; background: var(--rm-bg); color: var(--rm-text); }
.anki[open] { display: flex; flex-direction: column; }
.options { padding: 16px 22px; flex: 1; overflow: auto; font-size: 14px; }
.row, label { display: flex; align-items: center; gap: 8px; overflow-wrap: anywhere; }
.row { justify-content: space-between; padding: 8px 0; }
.choices { max-height: 145px; overflow-y: auto; }
.choices label { padding: 5px; }
.preview, .choices { background: var(--rm-soft); border-radius: 8px; padding: 8px; }
.preview { white-space: pre-line; margin-top: 10px; overflow-wrap: anywhere; }
.preview-nav { display: flex; align-items: center; font-size: 12px; color: var(--rm-muted); margin-bottom: 4px; }
.preview-nav span { margin-right: auto; }
.preview strong { font: 21px var(--rm-word-font); }
p { font-size: 13px; line-height: 1.5; margin-top: 6px; }
.anki > button { margin: 10px 22px 18px; }
</style>
