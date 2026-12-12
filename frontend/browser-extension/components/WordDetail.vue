<script lang="ts" setup>
import { computed } from 'vue';
import type { WordEntry } from '~/types';
import WordHistory from './WordHistory.vue';
import FilteredPractice from './practice/FilteredPractice.vue';
import { practicePageKey } from '~/services/practice-selection';
import RelatedForms from './RelatedForms.vue';
import type { StudyEdit } from '~/services/study';
import type { HistoryMatch } from './vocabulary-search';
import HighlightedText from './HighlightedText.vue';
import TranslationText from './TranslationText.vue';
import WordPronunciation from './WordPronunciation.vue';
import DictionaryCategoryBadges from './DictionaryCategoryBadges.vue';

const props = defineProps<{ wordEntry: WordEntry; match?: HistoryMatch; words?: WordEntry[] }>();
defineEmits<{ edit: [value: StudyEdit] }>();
const latestDefinition = computed(() => props.wordEntry.currentDefinition ?? props.wordEntry.history.at(-1)?.definition);
</script>

<template>
  <div class="word-detail">
    <h2 class="word-title rm-word">{{ wordEntry.word }}</h2>
    <DictionaryCategoryBadges :word="wordEntry.word" />
    <div class="word-meta">
      <span v-if="wordEntry.countKnown === false" class="count">Not recorded</span>
      <span v-else class="count">Forgotten {{ wordEntry.count }} {{ wordEntry.count === 1 ? 'time' : 'times' }}</span>
    </div>
    <WordPronunciation :word="wordEntry.word" :definition="latestDefinition" />
    <p v-if="latestDefinition && latestDefinition.word.toLowerCase() !== wordEntry.word.toLowerCase()" class="phonetic base-form">Base form: {{ latestDefinition.word }}</p>
    <div class="definition-section">
      <TranslationText :translation="latestDefinition?.translation" />
      <template v-if="latestDefinition?.meanings.length">
        <div v-for="(meaning, index) in latestDefinition.meanings" :key="index" class="meaning">
          <div class="part-of-speech">{{ meaning.partOfSpeech }}</div>
          <div v-for="(item, itemIndex) in meaning.definitions" :key="itemIndex" class="definition-item">
            <p class="definition-text">{{ item.definition }}</p>
            <p v-if="item.example" class="example"><HighlightedText :text="item.example" :word="wordEntry.word" /></p>
            <p v-if="typeof item.exampleTranslation === 'string'" class="example-translation" lang="zh-CN">{{ item.exampleTranslation }}</p>
          </div>
        </div>
      </template>
      <p v-else class="definition-text">{{ latestDefinition?.translation ? 'No English definition saved for this word.' : 'No definition saved for this word.' }}</p>
    </div>
    <RelatedForms v-if="words && wordEntry.study" :entry="wordEntry" :words="words" @edit="$emit('edit', $event)" />
    <FilteredPractice :words="words ?? []" :owner="wordEntry.owner ?? ''" v-slot="{ openPage }">
      <WordHistory :word="wordEntry.word" :history="wordEntry.history" :match="match" :study="wordEntry.study" @edit="$emit('edit', $event)">
        <template v-if="words && wordEntry.owner && wordEntry.id" #record-actions="{ record, event }">
          <button v-if="event && practicePageKey(record.url)" class="rm-text-action" type="button" aria-haspopup="dialog"
            @click="openPage({ url: record.url, entryId: wordEntry.id, eventId: event })">只练这篇</button>
        </template>
      </WordHistory>
    </FilteredPractice>
  </div>
</template>
