<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { HistoryRecord } from '~/types';
import HistoryItem from './HistoryItem.vue';
import type { HistoryMatch } from './vocabulary-search';

const props = withDefaults(defineProps<{ word: string; history: HistoryRecord[]; heading?: boolean; match?: HistoryMatch }>(), { heading: true });
const visibleCount = ref(10);
watch(() => props.word, () => { visibleCount.value = 10; });
// Put the hit first without mounting every intervening record or changing record numbers.
const records = computed(() => {
  const indices: number[] = props.match ? [props.match.index] : [];
  for (let i = props.history.length - 1; i >= 0 && indices.length < visibleCount.value; i--) {
    if (i !== props.match?.index) indices.push(i);
  }
  return indices.map(index => ({ record: props.history[index], number: index + 1, matched: index === props.match?.index }));
});
</script>

<template>
  <section class="history-section" aria-label="Word history">
    <h3 v-if="heading !== false" class="section-title">Records <span>· {{ history.length }}</span></h3>
    <HistoryItem v-for="item in records" :key="item.record.timestamp + ':' + item.number"
      :record="item.record" :word="word" :record-number="item.number" :show-definition="true"
      :match="item.matched ? match : undefined" />
    <p v-if="!history.length" class="context-text">No records yet. Click the bookmark counter to save this encounter.</p>
    <button v-if="visibleCount < history.length" class="rm-text-action" @click="visibleCount += 10">Show more records</button>
  </section>
</template>
