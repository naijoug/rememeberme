<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { WordEntry } from '~/types';
import type { StudyEdit } from '~/services/study';
import { relatedForms } from '~/services/study';

const props = defineProps<{ entry: WordEntry; words: WordEntry[] }>();
defineEmits<{ edit: [value: StudyEdit] }>();
const matches = computed(() => relatedForms(props.entry, props.words));
const selected = ref('');
const comparison = computed(() => matches.value.find(word => word.id === selected.value));
const linked = computed(() => props.entry.study?.linked.includes(selected.value));
watch(() => props.entry.id, () => { selected.value = ''; });
</script>

<template>
  <section v-if="matches.length" class="forms">
    <h3 class="section-title">相关词形</h3>
    <button v-for="other in matches" :key="other.id" class="rm-text-action" :aria-pressed="selected === other.id"
      @click="selected = selected === other.id ? '' : other.id!">
      {{ other.word }}{{ entry.study?.linked.includes(other.id!) ? ' · 已关联' : '' }}
    </button>
    <template v-if="comparison">
      <div v-if="linked" class="pair">
        <div v-for="item in [entry, comparison]" :key="item.id">
          <strong>{{ item.word }}</strong>
          <p v-if="!item.history.length">暂无记录</p>
          <p v-for="(record, index) in item.history.slice().reverse()" :key="index">
            {{ record.context || '暂无原句' }}
          </p>
        </div>
      </div>
      <p v-else class="settings-note">确认后可对照两词的历史，计数和复习进度各自独立。</p>
      <button class="rm-button rm-secondary" @click="$emit('edit', { kind: 'link', other: selected, enabled: !linked })">
        {{ linked ? '解除关联' : '确认关联' }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.forms { padding: 12px 0; border-top: 1px solid var(--rm-border); overflow-wrap: anywhere; }
.forms button { margin: 5px 10px 5px 0; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; max-height: 210px; overflow: auto; }
.pair > div { padding: 10px; border-radius: 8px; background: var(--rm-soft); }
.pair p { margin-top: 8px; font-size: 13px; line-height: 1.5; }
</style>
