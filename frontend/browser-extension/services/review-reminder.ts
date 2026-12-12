import { storage } from 'wxt/utils/storage';
import { reviewDay } from './review-queue';

export const reminderKey = 'local:reviewReminder';
const lastReminderKey = 'local:lastReviewReminder';
const alarmName = 'rememberme-daily-review';
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export function nextReminder(now: Date, time: string) {
  if (!timePattern.test(time)) throw new Error('请选择提醒时间。');
  const [hour, minute] = time.split(':').map(Number);
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next <= now) {
    next.setDate(next.getDate() + 1);
    next.setHours(hour, minute, 0, 0);
  }
  return next.getTime();
}

export async function reminderTime() {
  const time = await storage.getItem<string>(reminderKey);
  return time && timePattern.test(time) && await browser.permissions.contains({ permissions: ['notifications'] }) ? time : '';
}

export function startReminders(dueCount: () => Promise<number>) {
  let running = Promise.resolve();
  let listening = false;
  function bindClick() {
    if (listening || !browser.notifications?.onClicked) return;
    browser.notifications.onClicked.addListener(id => {
      if (id !== alarmName) return;
      void browser.notifications.clear(id);
      void browser.tabs.create({ url: browser.runtime.getURL('/popup.html') + '#review' });
    });
    listening = true;
  }
  async function schedule(fired: boolean) {
    const time = await reminderTime();
    if (!time) {
      await browser.alarms.clear(alarmName);
      if (browser.notifications) await browser.notifications.clear(alarmName).catch(() => {});
      return;
    }
    bindClick();
    const now = new Date();
    await browser.alarms.create(alarmName, { when: nextReminder(now, time) });
    if (!fired) return;
    const day = reviewDay(now.getTime());
    const localTime = [now.getHours(), now.getMinutes()].map(v => String(v).padStart(2, '0')).join(':');
    if (localTime < time || await storage.getItem(lastReminderKey) === day) return;
    const count = await dueCount();
    if (!count || await reminderTime() !== time) return;
    await browser.notifications.create(alarmName, {
      type: 'basic', title: '今日复习', message: '有 ' + count + ' 个单词到期，点击开始复习。',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
    });
    await storage.setItem(lastReminderKey, day);
  }
  function refresh(fired = false) {
    running = running.then(() => schedule(fired)).catch(() => console.warn('Review reminder unavailable.'));
    return running;
  }
  bindClick();
  browser.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === alarmName) return refresh(true);
  });
  browser.runtime.onInstalled.addListener(() => refresh());
  browser.runtime.onStartup.addListener(() => refresh());
  browser.permissions.onRemoved.addListener(change => {
    if (change.permissions?.includes('notifications')) return storage.removeItem(reminderKey);
  });
  storage.watch(reminderKey, () => refresh());
}
