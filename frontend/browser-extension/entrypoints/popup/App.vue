<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import VocabularyPanel from '~/components/VocabularyPanel.vue';
import TodayReview from '~/components/review/TodayReview.vue';
import AnkiExport from '~/components/AnkiExport.vue';
import FilteredPractice from '~/components/practice/FilteredPractice.vue';
import VideoCapture from '~/components/video/VideoCapture.vue';
import ReminderSettings from '~/components/review/ReminderSettings.vue';
import type { StudyEdit } from '~/services/study';
import CloudConnection from '~/components/CloudConnection.vue';
import SiteSettings from '~/components/SiteSettings.vue';
import ExplanationSettings from '~/components/ExplanationSettings.vue';
import { storageClient } from '~/services/storage-client';
import { saveTheme, watchTheme } from '~/services/theme';
import type { WordEntry } from '~/types';
import type { ThemePreference, ThemeState } from '~/types/theme';
import { ACCOUNT_SYNC_ENABLED, CONTEXT_EXPLANATION_ENABLED } from '~/config/backend';

const words = ref<WordEntry[]>([]);
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const success = ref('');
const theme = ref<ThemeState>({ preference: 'system', resolved: 'light' });
let stopTheme: (() => void) | undefined;
let successTimer: ReturnType<typeof setTimeout> | undefined;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
let refreshPending = false, disposed = false, readVersion = 0;

onMounted(() => {
  stopTheme = watchTheme(value => { theme.value = value; });
  void loadWords();
  if (ACCOUNT_SYNC_ENABLED) {
    void restoreAndRefresh();
    refreshTimer = setInterval(async () => {
      if (refreshPending || busy.value || document.hidden) return;
      refreshPending = true;
      try { await loadWords(false); } finally { refreshPending = false; }
    }, 5000);
  }
});
onUnmounted(() => { disposed = true; stopTheme?.(); clearTimeout(successTimer); clearInterval(refreshTimer); });

async function restoreAndRefresh() {
  error.value = '';
  try {
    const reply = await browser.runtime.sendMessage({ type: 'CLOUD_RESTORE' });
    if (reply && !reply.success) throw new Error(reply.error || 'Could not refresh account words.');
  } catch (cause) {
    if (!disposed) error.value = cause instanceof Error ? cause.message : 'Could not refresh account words.';
  } finally { if (!disposed) await loadWords(false); }
}

async function loadWords(showLoading = true) {
  const version = ++readVersion;
  if (showLoading) { error.value = ''; loading.value = true; }
  try {
    const latest = await storageClient.getAllWords();
    if (!disposed && version === readVersion && JSON.stringify(latest) !== JSON.stringify(words.value)) words.value = latest;
  } catch (cause) {
    if (showLoading && version === readVersion) error.value = cause instanceof Error ? cause.message : 'Could not open your vocabulary.';
  } finally { if (version === readVersion) loading.value = false; }
}
async function mutate(operation: () => Promise<void>, message = '') {
  if (busy.value) return;
  busy.value = true;
  readVersion++;
  error.value = '';
  success.value = '';
  try {
    await operation();
    words.value = await storageClient.getAllWords();
    if (message) {
      success.value = message;
      clearTimeout(successTimer);
      successTimer = setTimeout(() => { success.value = ''; }, 3000);
    }
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'The change could not be saved.'; }
  finally { busy.value = false; }
}
async function changeTheme(preference: ThemePreference) {
  try {
    await saveTheme(preference);
    theme.value = { preference, resolved: preference === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : preference };
  } catch { error.value = 'Could not save your appearance preference. Please try again.'; }
}
async function openPractice() {
  try { await browser.tabs.create({ url: browser.runtime.getURL('/practice.html') }); }
  catch { error.value = 'Could not open typing practice. Please try again.'; }
}
async function updateStudy(entry: WordEntry, edit: StudyEdit, finished?: (error: string) => void) {
  if (!entry.study || !entry.id || busy.value) {
    finished?.('词库正在更新，请稍后重试。');
    return;
  }
  await mutate(async () => {
    const reply = await browser.runtime.sendMessage({
      type: 'STUDY_EDIT', scope: entry.study!.scope, entryId: entry.id, edit,
    });
    if (!reply?.success) throw new Error(reply?.error || 'Reopen the vocabulary and try again.');
  });
  finished?.(error.value);
}
async function exportData() {
  if (busy.value) return;
  error.value = '';
  try {
    const json = await storageClient.exportData();
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vocabulary-counter-' + new Date().toISOString().split('T')[0] + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not export your vocabulary.'; }
}
</script>

<template>
  <VocabularyPanel
    :words="words" :loading="loading" :busy="busy" :error="error" :success="success"
    :theme="theme.resolved" :theme-preference="theme.preference"
    @retry="ACCOUNT_SYNC_ENABLED ? restoreAndRefresh() : loadWords()" @theme-change="changeTheme" @export="exportData"
    @delete="mutate(() => storageClient.deleteWord($event))"
    @reset="mutate(() => storageClient.resetCount($event))"
    @import="mutate(() => storageClient.importData($event), 'Data imported successfully!')"
    @practice="openPractice" @study="updateStudy"
  >
    <template v-if="ACCOUNT_SYNC_ENABLED" #account="{ showVocabulary }"><CloudConnection :data-theme="theme.resolved" @changed="loadWords" @view-words="showVocabulary" /></template>
    <template #review><TodayReview /></template>
    <template #tools="{ results, matches }">
      <div class="study-tools">
        <FilteredPractice v-if="words.length" :words="results" :owner="words[0]?.owner ?? ''" />
        <AnkiExport v-if="words.length" :words="results" :matches="matches" />
        <VideoCapture @saved="loadWords(false)" />
      </div>
    </template>
    <template #websites><SiteSettings /><ReminderSettings /><ExplanationSettings v-if="CONTEXT_EXPLANATION_ENABLED" /></template>
  </VocabularyPanel>
</template>

<style>
.study-tools { display: flex; align-items: center; justify-content: space-between; padding: 0 22px; gap: 8px; }
.study-tools > button { min-height: 32px; font-size: 13px; }
.vocabulary-counter:has(.study-tools dialog[open]) { min-height: 510px; }
</style>
