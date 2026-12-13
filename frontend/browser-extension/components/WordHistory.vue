<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { HistoryRecord } from '~/types';
import HistoryItem from './HistoryItem.vue';
import type { HistoryMatch } from './vocabulary-search';
import type { StudyDetails } from '~/types';
import { senseChoices, type StudyEdit } from '~/services/study';
import { canUseSentence, studySentence } from '~/services/study-sentence';

const props = withDefaults(defineProps<{ word: string; history: HistoryRecord[]; heading?: boolean; match?: HistoryMatch; study?: StudyDetails }>(), { heading: true });
defineEmits<{ edit: [value: StudyEdit] }>();
const visibleCount = ref(10);
watch(() => props.word, () => { visibleCount.value = 10; });
// Put the hit first without mounting every intervening record or changing record numbers.
const records = computed(() => {
  const indices: number[] = props.match ? [props.match.index] : [];
  for (let i = props.history.length - 1; i >= 0 && indices.length < visibleCount.value; i--) {
    if (i !== props.match?.index) indices.push(i);
  }
  return indices.map(index => {
    const record = props.history[index];
    const event = props.study?.events[index];
    const copy = studySentence(props.study?.sentences, event);
    return { record, number: index + 1, matched: index === props.match?.index, event,
      choices: event ? senseChoices(record.definition) : [],
      copy, canPin: event && canUseSentence(copy ?? record.context, props.word) };
  });
});
</script>

<template>
  <section class="history-section" aria-label="Word history">
    <h3 v-if="heading !== false" class="section-title">Records <span>· {{ history.length }}</span></h3>
    <HistoryItem v-for="item in records" :key="item.record.timestamp + ':' + item.number"
      :record="item.record" :word="word" :record-number="item.number" :show-definition="true"
      :match="item.matched ? match : undefined">
      <div v-if="item.copy" class="study-copy"><strong>学习例句</strong><p>{{ item.copy }}</p></div>
      <slot name="record-actions" :record="item.record" :event="item.event" :copy="item.copy" />
      <div v-if="study && item.event && (item.choices.length || item.canPin)" class="study-options">
        <label v-if="item.choices.length">本句义项
          <select :value="study.senses[item.event] || ''"
            @change="$emit('edit', { kind: 'sense', event: item.event, meaning: ($event.target as HTMLSelectElement).value })">
            <option value="">默认释义</option>
            <option v-for="choice in item.choices" :key="choice" :value="choice">{{ choice }}</option>
          </select>
        </label>
        <button v-if="item.canPin" class="rm-text-action" :aria-pressed="study.pinned === item.event"
          @click="$emit('edit', { kind: 'pin', event: item.event, enabled: study.pinned !== item.event })">
          {{ study.pinned === item.event ? '取消首选例句' : '设为首选例句' }}
        </button>
      </div>
    </HistoryItem>
    <p v-if="!history.length" class="context-text">No records yet. Click the bookmark counter to save this encounter.</p>
    <button v-if="visibleCount < history.length" class="rm-text-action" @click="visibleCount += 10">Show more records</button>
  </section>
</template>

<style scoped>
.study-copy { margin-top: 10px; padding: 10px 12px; border-radius: 8px; background: var(--rm-soft); overflow-wrap: anywhere; }
.study-copy strong { font-size: 12px; font-weight: 500; color: var(--rm-primary); }
.study-copy p { margin-top: 4px; font-size: 14px; white-space: pre-wrap; }
.study-options { margin-top: 9px; display: grid; justify-items: start; gap: 8px; font-size: 13px; }
.study-options label { display: flex; align-items: center; width: 100%; gap: 8px; }
.study-options select { flex: 1; min-width: 0; padding: 5px; color: var(--rm-text); background: var(--rm-soft); border: 1px solid var(--rm-border); border-radius: 6px; }
</style>
