<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { WordEntry } from '~/types';
import type { PracticeArticle, PracticeMode, PracticeView } from '~/types/practice';
import { PracticeClient } from '~/services/practice-client';
import { MAX_PRACTICE_WORDS } from '~/services/practice-engine';
import { practiceEntryVersion } from '~/services/practice-source';
import { pagePracticeWords, practiceGroups, samplePractice, type PracticeCandidate } from '~/services/practice-selection';
import { siteHostname } from '~/services/site-settings';

const props = defineProps<{ words: WordEntry[]; owner: string }>();
const dialog = ref<HTMLDialogElement>(), cancel = ref<HTMLButtonElement>();
const target = shallowRef<PracticeView>();
const groups = shallowRef(practiceGroups([]));
const hosts = computed(() => [...groups.value.sites.keys()].sort());
const scope = ref<'all' | 'today' | 'site'>('all'), hostname = ref('');
const mode = ref<PracticeMode>('copy');
const page = shallowRef<{ host: string; words: PracticeCandidate[]; anchor: PracticeArticle }>();
const selected = computed(() => page.value?.words ??
  (scope.value === 'site' ? groups.value.sites.get(hostname.value) ?? [] : groups.value[scope.value]));
const confirming = ref(false), saving = ref(false), problem = ref(''), pending = ref(false);
let client: PracticeClient, generation = 0;
const stale = '词库或练习已变更，请关闭后重新筛选。';

function invalidate() {
  generation++;
  target.value = undefined;
  confirming.value = false;
  page.value = undefined;
  groups.value = practiceGroups([]);
}
onUnmounted(invalidate);
watch([() => props.owner, () => props.words], () => {
  if (dialog.value?.open) { invalidate(); problem.value = stale; }
});
function close() {
  if (saving.value) return;
  invalidate();
  dialog.value?.close();
}
async function open(article?: PracticeArticle & { url: string }) {
  if (!props.owner || dialog.value?.open) return;
  const id = ++generation;
  scope.value = 'all';
  mode.value = 'copy';
  problem.value = '';
  pending.value = false;
  dialog.value?.showModal();
  try {
    client = new PracticeClient();
    if (client.pending) { pending.value = true; return; }
    const view = await client.get();
    if (id !== generation) return;
    if (view.owner !== props.owner || props.words.some(w => (w.owner !== undefined && w.owner !== view.owner)
      || (w.study && w.study.scope !== view.scope))) {
      problem.value = stale;
      return;
    }
    if (view.blocked || view.corrupt) { problem.value = view.blocked || '请先在设置中修复练习记录。'; return; }
    if (article) {
      const { url, entryId, eventId } = article;
      page.value = { host: siteHostname(url) ?? '', words: pagePracticeWords(props.words, url), anchor: { entryId, eventId } };
    } else {
      groups.value = practiceGroups(props.words);
      hostname.value = hosts.value[0] ?? '';
    }
    target.value = view;
  } catch {
    if (id === generation) problem.value = '无法读取练习进度，请稍后重试。';
  }
}
async function recover() {
  if (saving.value) return;
  saving.value = true;
  try {
    await client.recover();
    problem.value = '已检查上次保存，请从单词听写查看进度。';
  } catch { problem.value = '无法确认保存结果，请检查练习进度。'; }
  finally { pending.value = !!client.pending; saving.value = false; }
}
async function start(event: MouseEvent) {
  const view = target.value;
  if (!view || !selected.value.length || saving.value || problem.value || event.detail > 1) return;
  if (view.session && !view.session.completed && !confirming.value) {
    confirming.value = true;
    await nextTick();
    cancel.value?.focus();
    return;
  }
  const id = generation;
  saving.value = true;
  try {
    const latest = await client.get();
    if (id !== generation) return;
    if (latest.owner !== props.owner || latest.scope !== view.scope || latest.revision !== view.revision
      || latest.session?.id !== view.session?.id || latest.blocked || latest.corrupt) { problem.value = stale; return; }
    // A dialog left open across local midnight must not start yesterday's group.
    const entries = samplePractice(selected.value);
    if (scope.value === 'today' && practiceGroups(entries).today.length !== entries.length) { problem.value = stale; return; }
    const result = await client.command(view, {
      kind: 'start', mode: mode.value, replace: confirming.value,
      entryIds: entries.map(w => w.id), entryVersions: entries.map(practiceEntryVersion),
      ...(page.value ? { article: page.value.anchor } : {}),
    });
    if (id !== generation) return;
    if (!result.session || result.owner !== props.owner || result.scope !== view.scope) { problem.value = stale; return; }
    try {
      await browser.tabs.create({ url: browser.runtime.getURL('/practice.html') + '#filtered=' + result.session.id });
    } catch { problem.value = '练习已保存，请从单词听写继续。'; }
  } catch {
    if (id === generation) {
      pending.value = !!client.pending;
      problem.value = pending.value ? '' : '无法开始练习，请刷新词库后重新筛选。';
    }
  } finally {
    saving.value = false;
    if (id === generation && !problem.value && !pending.value) close();
  }
}
</script>

<template>
  <slot :open-page="open">
    <button type="button" class="rm-text-action" aria-haspopup="dialog" :disabled="!owner || !words.length" @click="open()">筛选练习</button>
  </slot>
  <dialog ref="dialog" class="filtered-practice" aria-labelledby="filtered-title" @cancel.prevent="close">
    <h2 id="filtered-title">{{ confirming && !problem && !pending ? '替换未完成的练习？' : page ? '只练这篇' : '筛选练习' }}</h2>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <p v-else-if="pending" role="alert">上次保存结果未知，请先恢复练习进度。</p>
    <p v-else-if="!target" role="status">正在读取练习进度…</p>
    <p v-else-if="confirming" role="alert">开始新一轮会替换当前词库中尚未完成的练习。已保存的单词不受影响。</p>
    <template v-else>
      <div v-if="page" class="page-source">
        <strong>{{ page.host }}</strong>
        <p>本页共保存 {{ selected.length }} 个可练习的词，已去重。</p>
      </div>
      <label v-else>练习范围
        <select v-model="scope" :disabled="saving">
          <option value="all">当前结果（{{ groups.all.length }}）</option>
          <option value="today">今天保存（{{ groups.today.length }}）</option>
          <option value="site">按站点</option>
        </select>
      </label>
      <label v-if="scope === 'site' && hosts.length">来源站点
        <select v-model="hostname" :disabled="saving">
          <option v-for="host in hosts" :key="host" :value="host">{{ host }}（{{ groups.sites.get(host)?.length }}）</option>
        </select>
      </label>
      <p v-if="scope === 'site'">想只练一篇？展开单词的保存记录，选择「只练这篇」。</p>
      <fieldset :disabled="saving">
        <legend>练习模式</legend>
        <label><input v-model="mode" type="radio" name="practice-mode" value="copy" /> 看词跟写</label>
        <label><input v-model="mode" type="radio" name="practice-mode" value="recall" /> 模糊听写</label>
      </fieldset>
      <p role="status">{{ selected.length ? `本轮随机练习 ${Math.min(selected.length, MAX_PRACTICE_WORDS)} 个词` : '当前范围内没有可练习的单词' }}</p>
    </template>
    <footer>
      <button ref="cancel" class="rm-button rm-quiet" type="button" :disabled="saving" @click="close">取消</button>
      <button v-if="pending" class="rm-button rm-primary" type="button" :disabled="saving" @click="recover">恢复进度</button>
      <button v-else-if="target && !problem" class="rm-button rm-primary" type="button" :disabled="saving || !selected.length"
        @click="start">{{ saving ? '正在启动…' : confirming ? '替换并开始' : '开始练习' }}</button>
    </footer>
  </dialog>
</template>

<style scoped>
:global(.vocabulary-counter:has(.filtered-practice[open])) { min-height: 420px; }
.filtered-practice {
  width: min(340px, 92vw); max-height: 94vh; margin: auto; padding: 20px;
  border: 1px solid var(--rm-border); border-radius: 12px; background: var(--rm-surface);
  color: var(--rm-text); box-shadow: var(--rm-shadow); font-size: 14px;
}
.filtered-practice[open] { display: grid; gap: 14px; }
.filtered-practice > label { min-width: 0; }
.filtered-practice::backdrop { background: var(--rm-overlay); }
.page-source { padding: 12px; border-radius: 8px; background: var(--rm-soft); overflow-wrap: anywhere; }
.page-source p { margin-top: 4px; font-size: 13px; }
h2 { font-size: 18px; }
select {
  display: block; width: 100%; margin-top: 5px; padding: 8px;
  border-radius: 7px; border: 1px solid var(--rm-border); background: var(--rm-bg);
}
fieldset { display: flex; gap: 18px; margin: 0; padding: 0; border: 0; }
legend { padding: 0 0 5px; }
input { margin: 0; vertical-align: middle; accent-color: var(--rm-primary); }
p { overflow-wrap: anywhere; color: var(--rm-muted); }
footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>
