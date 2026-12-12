<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Bookmark, Download, Headset, Settings, NavArrowLeft, NavArrowRight, Refresh, Search, Trash, Upload, IconoirProvider } from '@iconoir/vue';
import type { WordEntry } from '~/types';
import type { ResolvedTheme, ThemePreference } from '~/types/theme';
import WordList from './WordList.vue';
import WordDetail from './WordDetail.vue';
import type { StudyEdit } from '~/services/study';
import { findHistoryMatch, type HistoryMatch } from './vocabulary-search';
import PracticeRecords from './practice/PracticeRecords.vue';
import ConfirmDelete from './ConfirmDelete.vue';
import { PRIVACY_POLICY_URL } from '~/config/backend';
import { dictionaryCategories } from '~/services/dictionary-categories';

const props = withDefaults(defineProps<{
  words: WordEntry[]; loading?: boolean; busy?: boolean; error?: string; success?: string;
  theme?: ResolvedTheme; themePreference?: ThemePreference; initialWord?: string; logoUrl?: string;
}>(), { theme: 'light', themePreference: 'system', logoUrl: '/icon/48.png' });
const emit = defineEmits<{
  practice: [];
  study: [word: WordEntry, edit: StudyEdit, finished?: (error: string) => void];
  delete: [word: string]; reset: [word: string]; import: [text: string]; export: [];
  'theme-change': [theme: ThemePreference]; retry: [];
}>();
onMounted(() => { void dictionaryCategories.ensure?.(); });
const selected = ref<string | null>(props.initialWord || null);
const query = ref('');
const category = ref('');
const listScrollTop = ref(0);
const sortBy = ref<'count' | 'updatedAt'>('count');
const settingsOpen = ref(false);
const confirmWord = ref<string | null>(null);
const fileInput = ref<HTMLInputElement>();
const settingsButton = ref<HTMLButtonElement>();
const settingsBackButton = ref<HTMLButtonElement>();
const backButton = ref<HTMLButtonElement>();
const importError = ref('');
const selectedEntry = computed(() => props.words.find(entry => (entry.id ?? entry.word) === selected.value));
const results = computed(() => {
  const term = query.value.trim().toLowerCase();
  const matches = new Map<string, HistoryMatch>();
  const words = props.words.filter(entry => {
    if (!dictionaryCategories.matches(entry.word, category.value)) return false;
    // A spelling hit still opens the normal reading view.
    if (!term || entry.word.toLowerCase().includes(term)) return true;
    const match = findHistoryMatch(entry.history, term);
    if (!match) return false;
    matches.set(entry.id ?? entry.word, match);
    return true;
  });
  return { words, matches };
});
const displayedWords = computed(() => results.value.words.slice()
  .sort((a, b) => sortBy.value === 'count' ? b.count - a.count : b.updatedAt - a.updatedAt));
const selectedMatch = computed(() => selected.value ? results.value.matches.get(selected.value) : undefined);
watch(displayedWords, () => { listScrollTop.value = 0; });
watch(selectedEntry, entry => { if (!entry) { selected.value = null; confirmWord.value = null; } });
async function openWord(word: string) {
  selected.value = word;
  await nextTick();
  backButton.value?.focus({ preventScroll: true });
}
async function openSettings() {
  if (settingsOpen.value) return;
  settingsOpen.value = true;
  await nextTick(); settingsBackButton.value?.focus();
}
async function closeSettings() {
  settingsOpen.value = false;
  await nextTick(); settingsButton.value?.focus();
}
async function showVocabulary() {
  selected.value = null;
  query.value = '';
  category.value = '';
  listScrollTop.value = 0;
  await closeSettings();
}
function keydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || confirmWord.value || (event.target instanceof Element && event.target.closest('dialog'))) return;
  if (settingsOpen.value) { event.preventDefault(); void closeSettings(); }
  else selected.value = null;
}
function triggerImport() { fileInput.value?.click(); }
function changeAppearance(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === 'system' || value === 'light' || value === 'dark') emit('theme-change', value);
}
async function importFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  importError.value = '';
  try { emit('import', await file.text()); } catch { importError.value = 'Could not read this file. Please try another backup.'; }
  finally { input.value = ''; }
}
</script>

<template>
  <IconoirProvider :icon-props="{ color: 'currentColor', 'stroke-width': 1.5 }">
  <div class="vocabulary-counter rm-theme" :data-theme="theme" @keydown="keydown">
    <header class="rm-header">
      <template v-if="settingsOpen">
        <button ref="settingsBackButton" class="rm-icon-btn settings-back" aria-label="Back to vocabulary" @click="closeSettings">
          <NavArrowLeft width="23" height="23" aria-hidden="true" />
        </button>
        <h1 id="settings-title" class="rm-brand">Setting</h1>
      </template>
      <template v-else>
        <img class="brand-mark" :src="logoUrl" width="30" height="30" alt="" />
        <h1 class="rm-brand">Remember Me</h1>
        <div class="rm-header-actions">
          <button v-if="words.length && !selectedEntry" type="button" class="rm-icon-btn dictation-button"
            aria-label="单词听写" title="单词听写" :disabled="busy || loading" @click="emit('practice')">
            <Headset width="18" height="18" aria-hidden="true" />
          </button>
          <button ref="settingsButton" class="rm-icon-btn" aria-label="Settings" title="Settings" @click="openSettings">
            <Settings width="21" height="21" aria-hidden="true" />
          </button>
        </div>
      </template>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importFile" />
    </header>

    <div v-if="success" class="rm-banner success" role="status">{{ success }}</div>
    <div v-if="error || importError" class="rm-banner error" role="alert">{{ error || importError }} <button v-if="!words.length && !importError" class="rm-text-action" @click="emit('retry')">Try again</button></div>

    <section v-if="settingsOpen" id="vocabulary-settings" class="settings-page" aria-labelledby="settings-title">

      <section class="settings-section" aria-labelledby="appearance-heading">
        <h3 id="appearance-heading">Appearance</h3>
        <div class="settings-group">
          <label class="setting-row" for="appearance-preference">
            <span>Theme</span>
            <select id="appearance-preference" class="settings-select" aria-label="Theme" :value="themePreference" @change="changeAppearance">
              <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
            </select>
          </label>
        </div>
      </section>

      <slot name="account" :show-vocabulary="showVocabulary" />
      <slot name="websites" />
      <PracticeRecords />
      <p v-if="dictionaryCategories.status === 'loading'" role="status">Loading word lists…</p>
      <p v-else-if="dictionaryCategories.status === 'error'" role="status">Word lists could not be refreshed. Saved lists remain available; without a saved list, all words are shown.</p>
      <section v-if="dictionaryCategories.categories.length" class="settings-section" aria-labelledby="dictionary-coverage-heading">
        <h3 id="dictionary-coverage-heading">Local word lists</h3>
        <div class="settings-group">
          <a v-for="item in dictionaryCategories.categories" :key="item.category" class="setting-row" :href="item.sourceUrl" target="_blank" rel="noopener noreferrer">
            <span>{{ item.label }}</span><span>{{ item.covered.toLocaleString() }} / {{ item.target.toLocaleString() }}<small v-if="item.excluded" class="dictionary-excluded">{{ item.excluded }} other source entries excluded</small></span>
          </a>
        </div>
        <p class="settings-note">Single-word entries reviewed with AI assistance. Lists overlap and are not a complete exam syllabus. Source phrases and unsupported abbreviations are counted separately.</p>
      </section>

      <section class="settings-section" aria-labelledby="backups-heading">
        <h3 id="backups-heading">Backups</h3>
        <div class="settings-group">
          <button class="setting-row row-action" :disabled="busy" @click="triggerImport">
            <span>Import backup</span><Upload class="row-chevron" width="17" height="17" aria-hidden="true" />
          </button>
          <button class="setting-row row-action" :disabled="busy || loading" @click="emit('export')">
            <span>Export vocabulary</span><Download class="row-chevron" width="17" height="17" aria-hidden="true" />
          </button>
        </div>
        <p class="section-note">Imports add to the current vocabulary. Backups include saved sentences and source links.</p>
      </section>

      <section class="settings-section" aria-labelledby="support-heading">
        <h3 id="support-heading">Support</h3>
        <div class="settings-group">
          <a class="setting-row row-action" :href="PRIVACY_POLICY_URL" target="_blank" rel="noopener noreferrer">
            <span>Privacy &amp; support</span><NavArrowRight class="row-chevron" width="16" height="16" aria-hidden="true" />
          </a>
        </div>
      </section>
    </section>
    <main v-else class="vocabulary-main" :aria-busy="loading || busy">
      <div v-if="loading && !words.length" class="loading" role="status">Opening your vocabulary…</div>
      <div v-else-if="selectedEntry" class="detail-view">
        <button ref="backButton" class="back-link" :class="{ 'search-back': selectedMatch }" @click="selected = null"><NavArrowLeft width="17" height="17" aria-hidden="true" /><span>Vocabulary</span><span aria-hidden="true">/</span><span>{{ selectedEntry.word }}</span></button>
        <WordDetail :word-entry="selectedEntry" :words="words" :match="selectedMatch"
          @edit="(edit, finished) => emit('study', selectedEntry!, edit, finished)" />
        <div class="word-actions">
          <button class="rm-text-action reset-btn" :disabled="busy" @click="emit('reset', selectedEntry.id ?? selectedEntry.word)"><Refresh width="18" height="18" aria-hidden="true" />Reset count</button>
          <button class="rm-text-action delete-btn" :disabled="busy" @click="confirmWord = selectedEntry.word"><Trash width="17" height="17" aria-hidden="true" />Delete</button>
        </div>
      </div>
      <template v-else-if="words.length">
        <div class="list-tools">
          <label class="search-field"><Search width="17" height="17" aria-hidden="true" /><input v-model="query" type="search" aria-label="Search vocabulary" placeholder="Find a word, sentence or domain" /></label>
          <div class="list-heading"><div><strong>Vocabulary</strong><span class="word-total"><template v-if="query.trim() || category">{{ displayedWords.length }} of </template>{{ words.length }} {{ words.length === 1 ? 'word' : 'words' }}</span></div>
            <label class="sort-control"><select v-model="sortBy" aria-label="Sort vocabulary"><option value="count">Most forgotten</option><option value="updatedAt">Last updated</option></select></label>
            <label v-if="dictionaryCategories.categories.length" class="sort-control"><select v-model="category" aria-label="Filter vocabulary by word list"><option value="">All word lists</option><option v-for="item in dictionaryCategories.categories" :key="item.category" :value="item.category">{{ item.label }}</option></select></label>
          </div>
        </div>
        <slot v-if="!loading" name="review" />
        <slot v-if="!loading" name="tools" :results="displayedWords" :matches="results.matches" />
        <WordList v-if="displayedWords.length" :words="displayedWords" :matches="results.matches" :initial-scroll-top="listScrollTop" @scroll-position="listScrollTop = $event" @select="openWord" />
        <div v-else class="empty"><h2>No matching words</h2><p>Try another word, sentence or domain.</p><button class="rm-button rm-secondary" @click="query = ''; category = ''">Clear filters</button></div>
      </template>
      <div v-else class="empty">
        <Bookmark width="32" height="32" stroke-width="1.3" aria-hidden="true" />
        <h2>Your words start here</h2>
        <p>No words saved yet. Select an English word on a webpage, then click the bookmark counter to record it here.</p>
        <button class="rm-button rm-secondary" @click="triggerImport">Import a backup</button>
        <slot name="tools" :results="[]" :matches="results.matches" />
      </div>
    </main>
    <ConfirmDelete v-if="confirmWord" :word="confirmWord" :busy="busy" @cancel="confirmWord = null" @confirm="emit('delete', selectedEntry?.id ?? confirmWord); confirmWord = null" />
  </div>
  </IconoirProvider>
</template>

<style scoped>
.rm-theme .search-back {
  position: sticky;
  top: -9px;
  padding-block: 9px;
  z-index: 1;
  width: 100%;
  background: var(--rm-bg);
}
.rm-theme .search-back span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
