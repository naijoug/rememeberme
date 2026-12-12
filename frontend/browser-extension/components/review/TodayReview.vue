<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { NavArrowLeft, NavArrowRight } from '@iconoir/vue';
import { getReview, answerReview, watchReview } from '~/services/review-client';
import type { ReviewCard, ReviewGrade, ReviewView } from '~/types/review';
import HighlightedText from '../HighlightedText.vue';

const view = ref<ReviewView>();
const dialog = ref<HTMLDialogElement>();
const opener = ref<HTMLButtonElement>();
const clozeButton = ref<HTMLButtonElement>();
const body = ref<HTMLElement>();
const open = ref(false), cloze = ref(false), learning = ref(false);
const revealed = ref(false), exampleIndex = ref(0);
const error = ref(''), notice = ref(''), checking = ref(false);
const pending = ref<ReviewView>();
const grades = [['forgot', '忘了'], ['fuzzy', '模糊'], ['remembered', '记得']] as const;
let generation = 0;
let stopWatching: (() => void) | undefined;

const problem = computed(() => error.value || view.value?.blocked);
const counts = computed(() => `到期 ${view.value?.dueCount} · 可学新词 ${view.value?.newCount}`);
const nextDue = computed(() => {
  const time = view.value?.nextDueAt;
  if (time == null) return '';
  return new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
});
const canStartNew = computed(() => view.value?.dueCount === 0 && view.value.newCount > 0 && view.value.card?.isNew);
const card = computed(() => {
  const item = view.value?.card;
  if (problem.value || checking.value || (item?.isNew && !(canStartNew.value && learning.value))) return;
  return item;
});
const example = computed(() => card.value?.examples[exampleIndex.value]);
const meaning = computed(() => example.value?.meaning || card.value?.meaning);
const source = computed(() => {
  if (!example.value?.url) return;
  try {
    const url = new URL(example.value.url);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url;
  } catch { /* Malformed history URLs stay inactive. */ }
});

function sameCard(a?: ReviewCard, b?: ReviewCard) {
  if (!a || !b) return a === b;
  return a.entryId === b.entryId && a.version === b.version && a.isNew === b.isNew
    && a.word === b.word && a.meaning === b.meaning && a.examples.length === b.examples.length
    && a.examples.every((item, index) => {
      const other = b.examples[index];
      return item.masked === other.masked && item.sentence === other.sentence && item.url === other.url
        && item.meaning === other.meaning && item.currentMeaning === other.currentMeaning
        && item.chosenMeaning === other.chosenMeaning;
    });
}

async function focusBody() {
  await nextTick();
  if (open.value && body.value) {
    body.value.scrollTop = 0;
    body.value.focus();
  }
}

function resetCard() {
  revealed.value = false;
  exampleIndex.value = 0;
  void focusBody();
}

function take(next: ReviewView) {
  const previous = view.value;
  const switched = previous && previous.scope !== next.scope;
  const changed = !sameCard(previous?.card, next.card) || switched || problem.value !== next.blocked;
  view.value = next;
  checking.value = false;
  error.value = '';
  if (!changed) return;
  if (switched) {
    if (open.value) closeReview();
    notice.value = '词库已切换，请重新开始复习。';
  } else if (open.value && previous?.card && !pending.value && !problem.value && !notice.value) {
    notice.value = '复习队列已更新。';
  }
  if (!canStartNew.value || problem.value) learning.value = false;
  pending.value = undefined;
  resetCard();
}

async function refresh() {
  const id = ++generation;
  try {
    const next = await getReview();
    // An in-flight grade also produces invalidations before its server response.
    if (id === generation && (!pending.value || next.scope !== pending.value.scope)) take(next);
  } catch {
    if (id !== generation) return;
    checking.value = false;
    error.value = '无法加载复习队列。';
    learning.value = false;
    resetCard();
  }
}

onMounted(() => {
  stopWatching = watchReview(refresh);
  if (location.hash === '#review') {
    history.replaceState(null, '', location.pathname);
    start(false);
  } else void refresh();
});
onUnmounted(() => {
  generation++;
  pending.value = undefined;
  stopWatching?.();
});

function start(useCloze: boolean) {
  if (open.value) return;
  cloze.value = useCloze;
  open.value = true;
  notice.value = '';
  dialog.value?.showModal();
  resetCard();
  void refresh();
}

function closeReview() {
  open.value = false;
  learning.value = false;
  notice.value = '';
  dialog.value?.close();
  (cloze.value && view.value?.card && !problem.value ? clozeButton.value : opener.value)?.focus();
}

async function grade(result: ReviewGrade, event: MouseEvent) {
  const current = view.value;
  if (!open.value || !current || !card.value || !revealed.value || pending.value || event.detail > 1) return;
  pending.value = current;
  notice.value = '';
  const id = ++generation;
  try {
    const next = await answerReview(current, result);
    if (pending.value !== current) return;
    const latest = id === generation ? next : await getReview();
    if (pending.value !== current) return;
    if (latest.scope !== current.scope || latest.blocked || !sameCard(current.card, latest.card)) {
      take(latest);
      return;
    }
  } catch {
    if (pending.value !== current) return;
    notice.value = '未能确认评分，请核对复习进度。';
  } finally {
    if (pending.value === current) pending.value = undefined;
  }
  // Reconcile an uncertain reply without replaying the grade.
  checking.value = true;
  resetCard();
  await refresh();
}
</script>

<template>
  <section class="review-launcher" lang="zh-Hans">
    <button ref="opener" class="review-open" aria-haspopup="dialog" @click="start(false)">
      <strong>今日复习</strong>
      <span>{{ problem ? '暂不可用' : view ? counts : '加载中…' }}</span>
      <NavArrowRight width="15" height="15" aria-hidden="true" />
    </button>
    <button v-if="view?.card && !problem" ref="clozeButton" class="review-cloze" aria-haspopup="dialog" @click="start(true)">原句填空</button>
    <span v-if="!open && notice" role="status">{{ notice }}</span>
  </section>
  <dialog ref="dialog" class="review-dialog" aria-labelledby="review-title" lang="zh-Hans"
    @keydown.esc.stop.prevent="closeReview" @cancel.prevent="closeReview">
    <template v-if="open">
      <header class="rm-header">
        <button class="rm-icon-btn" aria-label="返回词库" @click="closeReview">
          <NavArrowLeft width="23" height="23" aria-hidden="true" />
        </button>
        <h2 id="review-title" class="rm-brand">{{ cloze ? '原句填空' : '今日复习' }}</h2>
        <span v-if="view && !problem" class="review-note">{{ counts }}</span>
      </header>
      <div ref="body" class="review-body" tabindex="-1" aria-live="polite">
        <p v-if="notice" class="review-note" role="status">{{ notice }}</p>
        <p v-if="problem" role="alert">{{ problem }}</p>
        <p v-else-if="!view || checking" role="status">加载中…</p>
        <template v-else-if="card">
          <p class="review-note">{{ card.isNew ? '新词' : '到期词' }}</p>
          <p v-if="cloze && !revealed && example?.masked" class="review-prompt">{{ example.masked }}</p>
          <template v-else>
            <h3 class="rm-word">{{ card.word }}</h3>
            <p v-if="!revealed" class="review-note">{{ cloze ? '暂无合适的原句，请回想词义。' : '回想一下这个词的意思。' }}</p>
            <template v-else>
              <template v-if="example">
                <p class="example"><HighlightedText :text="example.sentence" :word="card.word" /></p>
                <div class="review-sources">
                  <a v-if="source" :href="source.href" target="_blank" rel="noopener noreferrer">{{ source.hostname }}</a>
                  <button v-if="card.examples.length > 1" class="rm-text-action" :disabled="!!pending"
                    @click="exampleIndex = (exampleIndex + 1) % card.examples.length">
                    换一句 {{ exampleIndex + 1 }}/{{ card.examples.length }}
                  </button>
                </div>
              </template>
              <div v-if="meaning" class="review-definition">
                <p class="review-note">{{ example?.chosenMeaning ? '本句义项' : !example?.meaning || example.currentMeaning ? '当前释义' : '保存时的词典释义' }}</p>
                <p>{{ meaning }}</p>
              </div>
              <p v-else class="review-note">暂无释义</p>
            </template>
          </template>
        </template>
        <template v-else>
          <h3>{{ canStartNew ? '暂无到期词' : '今日复习已完成' }}</h3>
          <p v-if="canStartNew">今天还可以学 {{ view.newCount }} 个新词。</p>
          <p v-if="nextDue" class="review-note">下次复习 {{ nextDue }}</p>
        </template>
      </div>
      <footer v-if="!checking" class="review-actions" :aria-busy="!!pending">
        <button v-if="problem" class="rm-button rm-primary" @click="refresh">重新加载</button>
        <template v-else-if="card">
          <button v-if="!revealed" class="rm-button rm-primary" :disabled="!!pending" @click="revealed = true; focusBody()">揭晓答案</button>
          <template v-else>
            <button v-for="[result, label] in grades" :key="result" class="rm-button"
              :class="result === 'remembered' ? 'rm-primary' : 'rm-quiet'" :disabled="!!pending"
              @click="grade(result, $event)">{{ label }}</button>
          </template>
        </template>
        <template v-else-if="view">
          <button class="rm-button rm-quiet" @click="closeReview">完成</button>
          <button v-if="canStartNew" class="rm-button rm-primary" @click="learning = true; resetCard()">学习新词</button>
        </template>
      </footer>
    </template>
  </dialog>
</template>

<style scoped src="./TodayReview.css"></style>
