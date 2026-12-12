<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { storage } from 'wxt/utils/storage';
import { reminderKey, reminderTime } from '~/services/review-reminder';

const enabled = ref(false), time = ref('19:00'), busy = ref(true), error = ref('');
onMounted(async () => {
  try {
    const current = await reminderTime();
    enabled.value = !!current;
    if (current) time.value = current;
  } catch { error.value = '无法读取提醒设置。'; }
  finally { busy.value = false; }
});

async function update(next: boolean, value: string) {
  if (busy.value || !value) return;
  busy.value = true;
  error.value = '';
  try {
    if (next) {
      if (!enabled.value && !await browser.permissions.request({ permissions: ['notifications'] })) {
        error.value = '浏览器未授予通知权限。';
        return;
      }
      await storage.setItem(reminderKey, value);
      time.value = value;
    } else await storage.removeItem(reminderKey);
    enabled.value = next;
  } catch { error.value = '无法保存提醒设置，请重试。'; }
  finally { busy.value = false; }
}
</script>
<template>
  <section class="settings-section">
    <h3>复习提醒</h3>
    <div class="settings-group">
      <button class="setting-row row-action" role="switch" :aria-checked="enabled" :disabled="busy"
        @click="update(!enabled, time)">
        每日提醒 <span class="row-value">{{ enabled ? '已开启' : '已关闭' }}</span>
      </button>
      <label v-if="enabled" class="setting-row">本机时间
        <input type="time" required :disabled="busy" :value="time" @change="update(true, ($event.target as HTMLInputElement).value)" />
      </label>
    </div>
    <p class="section-note">仅在有到期词时发送，每天最多一次。通知只显示数量。</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>
