<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { readCachedWord } from '~/services/lookup-cache-client';
import { formatChineseTranslation } from '~/services/pinyin-format';
const props = defineProps<{ word?: string; meaning: string; source: string; obscured?: boolean }>();
const cached = ref(''), cachedSource = ref('');
watch(() => [props.word, props.meaning, props.source], async (_, _old, cleanup) => {
  let cancelled = false; cleanup(() => { cancelled = true; }); cached.value = ''; cachedSource.value = '';
  if (!props.word || ['article', 'magpie', 'hermes', 'mymemory', 'rememberme-dict'].includes(props.source)) return;
  let entry = await readCachedWord(props.word.toLowerCase());
  // One more bounded local read can pick up a just-finished legacy migration.
  if (!entry.translation && !cancelled) entry = await readCachedWord(props.word.toLowerCase());
  if (!cancelled && entry.translation) { cached.value = entry.translation.text; cachedSource.value = entry.translation.source ?? ''; }
}, { immediate: true });
const full = computed(() => formatChineseTranslation(cached.value || props.meaning));
const brief = computed(() => full.value.length > 180 ? full.value.slice(0, 177) + '…' : full.value);

</script>
<template>
  <p class="practice-meaning" :class="{ 'is-frosted': obscured }" :aria-hidden="obscured || undefined" :title="obscured ? undefined : `${cached ? 'Cached Chinese meaning' : 'Saved meaning'} · ${cached ? cachedSource : source}\n${full || 'No saved meaning'}`">{{ brief || '暂无已保存的释义' }}</p>
</template>
