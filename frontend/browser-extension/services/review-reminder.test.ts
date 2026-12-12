import { afterEach, expect, it, vi } from 'vitest';
import { nextReminder, reminderKey, startReminders } from './review-reminder';

const values = vi.hoisted(() => new Map<string, string>());
vi.mock('wxt/utils/storage', () => ({ storage: {
  getItem: async (key: string) => values.get(key),
  setItem: async (key: string, value: string) => values.set(key, value),
  removeItem: async (key: string) => values.delete(key),
  watch: vi.fn(),
} }));

afterEach(() => {
  values.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('schedules the next local day after the chosen time and rejects invalid settings', () => {
  const now = new Date(2026, 11, 31, 19, 0);
  expect(nextReminder(now, '19:00')).toBe(new Date(2027, 0, 1, 19, 0).getTime());
  expect(nextReminder(now, '19:01')).toBe(new Date(2026, 11, 31, 19, 1).getTime());
  expect(() => nextReminder(now, '24:00')).toThrow();
});

it('checks consent, skips empty queues, serializes duplicate alarms and routes clicks to review', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 12, 19, 1));
  const onAlarm = { addListener: vi.fn() }, onClicked = { addListener: vi.fn() };
  const event = { addListener: vi.fn() };
  const notify = vi.fn(), open = vi.fn(), contains = vi.fn().mockResolvedValue(false);
  vi.stubGlobal('browser', {
    notifications: { onClicked, create: notify, clear: vi.fn().mockResolvedValue(true) },
    permissions: { contains, onRemoved: event },
    alarms: { onAlarm, create: vi.fn(), clear: vi.fn() },
    runtime: { onStartup: event, onInstalled: event, getURL: (path: string) => 'chrome-extension://test' + path },
    tabs: { create: open },
  });
  const count = vi.fn().mockResolvedValueOnce(0).mockResolvedValue(3);
  startReminders(count);
  const fire = () => onAlarm.addListener.mock.calls[0][0]({ name: 'rememberme-daily-review' });
  await fire();
  values.set(reminderKey, '19:00');
  await fire();
  expect(count).not.toHaveBeenCalled();
  contains.mockResolvedValue(true);
  await fire();
  expect(notify).not.toHaveBeenCalled();
  await Promise.all([fire(), fire()]);
  expect(notify).toHaveBeenCalledTimes(1);
  const [id, content] = notify.mock.calls[0];
  expect(content.message).toContain('3');
  onClicked.addListener.mock.calls[0][0](id);
  expect(open).toHaveBeenCalledWith({ url: 'chrome-extension://test/popup.html#review' });
});
