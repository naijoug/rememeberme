<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { MAX_SENTENCE, sentencePreview, studySentence } from '~/services/study-sentence';
import type { StudyEdit } from '~/services/study';

const props = defineProps<{ word: string; event: string; original: string; sentences?: Record<string, string> }>();
const emit = defineEmits<{ close: []; save: [edit: StudyEdit, finished: (error: string) => void] }>();
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLTextAreaElement>();
const current = computed(() => studySentence(props.sentences, props.event));
const previous = current.value;
const original = props.original.trim();
const draft = ref(previous ?? original);
const saving = ref(false), failure = ref(''), selecting = ref(false);
const text = computed(() => draft.value.trim());
const preview = computed(() => sentencePreview(text.value, props.word));
const restoring = computed(() => previous !== null && text.value === original);
const stale = computed(() => !saving.value && current.value !== previous);
const problem = computed(() => stale.value ? '例句已在其他窗口更新，请重新打开编辑器。'
  : failure.value || (restoring.value ? '' : preview.value.error));
const canSave = computed(() => !saving.value && !stale.value && (restoring.value ||
  (!!preview.value.sentence && text.value !== (previous ?? original))));

onMounted(() => {
  dialog.value?.showModal();
  input.value?.focus();
});
onBeforeUnmount(() => dialog.value?.close());

function selectionChanged() {
  const field = input.value;
  selecting.value = !!field && field.selectionEnd > field.selectionStart;
}
function replaceDraft(value: string) {
  draft.value = value;
  failure.value = '';
  selecting.value = false;
  void nextTick(() => {
    input.value?.focus();
    input.value?.setSelectionRange(0, 0);
  });
}
function trimSelection() {
  const field = input.value;
  if (!field || field.selectionStart === field.selectionEnd) return;
  replaceDraft(field.value.slice(field.selectionStart, field.selectionEnd).trim());
}
function save() {
  if (!canSave.value) return;
  saving.value = true;
  failure.value = '';
  emit('save', { kind: 'sentence', event: props.event, previous, sentence: restoring.value ? null : text.value }, error => {
    saving.value = false;
    if (error) failure.value = error;
    else emit('close');
  });
}
</script>

<template>
  <dialog ref="dialog" class="sentence-editor" lang="zh-Hans" aria-labelledby="sentence-title"
    @cancel.prevent="!saving && emit('close')" @keydown.esc.stop.prevent="!saving && emit('close')">
    <header>
      <h2 id="sentence-title">编辑学习例句</h2>
      <span class="target">{{ word }}</span>
    </header>
    <div class="editor-body">
      <p>仅用于本机复习和 Anki 导出，原始记录保留。</p>
      <textarea ref="input" v-model="draft" aria-label="学习例句" aria-describedby="sentence-feedback"
        :disabled="saving" :spellcheck="false" autocomplete="off" rows="4"
        @input="failure = ''; selectionChanged()" @select="selectionChanged" @keyup="selectionChanged" @mouseup="selectionChanged" />
      <div class="tools">
        <button type="button" class="rm-text-action" :disabled="!selecting || saving" @click="trimSelection">只保留选中部分</button>
        <span :class="{ over: text.length > MAX_SENTENCE }">{{ text.length }} / {{ MAX_SENTENCE }}</span>
      </div>
      <div id="sentence-feedback" aria-live="polite">
        <p v-if="problem" class="over" role="alert">{{ problem }}</p>
        <p v-else-if="restoring">确认后将移除学习副本，恢复使用原始记录。</p>
        <div v-else-if="preview.parts" class="preview">
          <h3>例句预览</h3>
          <p><template v-for="(part, index) in preview.parts" :key="index"><mark v-if="index % 2">{{ part }}</mark><template v-else>{{ part }}</template></template></p>
          <h3>原句填空</h3>
          <p class="masked">{{ preview.masked }}</p>
        </div>
      </div>
    </div>
    <footer>
      <button class="rm-text-action" type="button" :disabled="saving || text === original"
        @click="replaceDraft(original)">恢复原句</button>
      <button class="rm-button rm-quiet" type="button" :disabled="saving" @click="emit('close')">取消</button>
      <button class="rm-button rm-primary" type="button" :disabled="!canSave" @click="save">
        {{ saving ? '保存中…' : restoring ? '确认恢复' : '保存例句' }}
      </button>
    </footer>
  </dialog>
</template>

<style scoped>
:global(.vocabulary-counter:has(.sentence-editor[open])) { min-height: 510px; }
.sentence-editor {
  width: min(366px, 94vw); height: min(462px, 94vh); max-height: none; padding: 0; margin: auto;
  border-radius: 14px; border: 1px solid var(--rm-border);
  background: var(--rm-bg); color: var(--rm-text); box-shadow: var(--rm-shadow);
  font-size: 13px; overflow-wrap: anywhere;
}
.sentence-editor[open] { display: flex; flex-direction: column; }
.sentence-editor::backdrop { background: var(--rm-overlay); }
header, footer, .tools { display: flex; align-items: center; gap: 8px; }
header { padding: 16px 18px 6px; justify-content: space-between; }
h2 { font-size: 17px; }
.target { max-width: 48%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font: 600 19px var(--rm-word-font); color: var(--rm-primary); }
.editor-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 18px 14px; color: var(--rm-muted); }
textarea {
  display: block; width: 100%; resize: vertical; min-height: 72px; margin-top: 12px;
  padding: 10px 12px; font: 15px/1.45 var(--rm-font); border-radius: 8px;
  background: var(--rm-surface); color: var(--rm-text); border: 1px solid var(--rm-border);
}
textarea:focus { outline: 2px solid var(--rm-primary); outline-offset: 1px; }
.tools { justify-content: space-between; font-size: 12px; margin: 3px 0; }
.tools .rm-text-action { color: var(--rm-primary); }
.over { color: var(--rm-error); }
.preview { background: var(--rm-soft); padding: 12px; border-radius: 9px; }
h3 { font-size: 12px; font-weight: 500; }
.preview p { white-space: pre-wrap; color: var(--rm-text); font: 16px/1.45 var(--rm-word-font); margin-top: 4px; }
.preview p + h3 { border-top: 1px solid var(--rm-border); margin-top: 10px; padding-top: 10px; }
footer { padding: 12px 18px; background: var(--rm-surface); border-top: 1px solid var(--rm-border); }
footer .rm-text-action { margin-right: auto; }
</style>
