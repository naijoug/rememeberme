import { storage } from 'wxt/utils/storage';

export const SITE_SETTINGS_KEY = 'local:siteSettings';
export interface SiteSettings { schemaVersion: 1; disabledHosts: string[]; highlightHosts?: string[] }
export interface SiteAccess { enabled: boolean; hostname: string | null; error?: string; highlight?: boolean }
export interface SiteStatus { settings: SiteSettings | null; error?: string; hostname: string | null; tabId?: number; enabled: boolean }
const invalid = () => new Error('Website settings could not be read. Restore website settings to resume lookups.');

export function siteHostname(url: string | undefined): string | null {
  try {
    const parsed = new URL(url ?? '');
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.hostname.toLowerCase().replace(/\.$/, '') || null : null;
  } catch { return null; }
}
function normalizeHostname(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 253 || /[\s/@?#\\]/.test(value)) throw invalid();
  const url = new URL('https://' + value);
  if (url.port || url.pathname !== '/' || !url.hostname) throw invalid();
  return siteHostname(url.href)!;
}
export function parseSiteSettings(raw: unknown): SiteSettings {
  if (raw == null) return { schemaVersion: 1, disabledHosts: [] };
  if (typeof raw !== 'object' || Array.isArray(raw)) throw invalid();
  const value = raw as Record<string, unknown>;
  // v0 is the prototype schema; migrate in memory and persist only on an explicit edit.
  if (![0, 1].includes(value.schemaVersion as number) || !Array.isArray(value.disabledHosts) || value.disabledHosts.length > 500) throw invalid();
  const disabledHosts = new Set(value.disabledHosts.map(normalizeHostname));
  const settings: SiteSettings = { schemaVersion: 1, disabledHosts: [...disabledHosts].sort() };
  // Only explicit, canonical v1 grants can authorize a vocabulary read.
  if (value.schemaVersion === 1 && value.highlightHosts !== undefined) {
    const hosts = value.highlightHosts;
    if (!Array.isArray(hosts) || hosts.length > 500 || hosts.some(host => normalizeHostname(host) !== host)) throw invalid();
    const allowed = [...new Set<string>(hosts)].filter(host => !disabledHosts.has(host)).sort();
    if (allowed.length) settings.highlightHosts = allowed;
  }
  return settings;
}

export class SiteSettingsStore {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private persistence = {
    read: () => storage.getItem<unknown>(SITE_SETTINGS_KEY),
    write: (value: SiteSettings) => storage.setItem(SITE_SETTINGS_KEY, value),
  }) {}
  private serial<T>(operation: () => Promise<T>): Promise<T> {
    const task = this.queue.then(operation);
    this.queue = task.catch(() => {});
    return task;
  }
  read(): Promise<SiteSettings> { return this.serial(async () => parseSiteSettings(await this.persistence.read())); }
  setEnabled(hostname: string, enabled: boolean): Promise<SiteSettings> {
    return this.serial(async () => {
      const host = normalizeHostname(hostname);
      const current = parseSiteSettings(await this.persistence.read());
      const hosts = new Set(current.disabledHosts);
      if (enabled) hosts.delete(host); else hosts.add(host);
      const next = parseSiteSettings({ ...current, disabledHosts: [...hosts] });
      await this.persistence.write(next); return next;
    });
  }
  setHighlight(hostname: string, enabled: boolean): Promise<SiteSettings> {
    return this.serial(async () => {
      const current = parseSiteSettings(await this.persistence.read());
      if (normalizeHostname(hostname) !== hostname) throw invalid();
      if (enabled && current.disabledHosts.includes(hostname)) throw new Error('Enable this website before highlighting words.');
      const hosts = new Set(current.highlightHosts);
      if (enabled) hosts.add(hostname); else hosts.delete(hostname);
      const next = parseSiteSettings({ ...current, highlightHosts: [...hosts] });
      await this.persistence.write(next); return next;
    });
  }
  reset(): Promise<SiteSettings> {
    return this.serial(async () => {
      const next: SiteSettings = { schemaVersion: 1, disabledHosts: [] };
      await this.persistence.write(next); return next;
    });
  }
  async access(url: string | undefined): Promise<SiteAccess> {
    const hostname = siteHostname(url);
    try {
      const settings = await this.read();
      const readableFile = url?.startsWith('file:') === true;
      const enabled = hostname ? !settings.disabledHosts.includes(hostname) : readableFile;
      return { hostname, enabled, highlight: Boolean(enabled && hostname && settings.highlightHosts?.includes(hostname)) };
    } catch (error) { return { hostname, enabled: false, error: error instanceof Error ? error.message : 'Website settings unavailable.' }; }
  }
}
export const siteSettings = new SiteSettingsStore();

/** Watch settings changes, but always ask the background for the trusted top-level site. */
export function watchSiteAccess(listener: (value: SiteAccess) => void): () => void {
  let active = true, revision = 0;
  listener({ enabled: false, hostname: null });
  const refresh = () => {
    const version = ++revision;
    // Keep an already-enabled page open until its own policy is resolved.
    // Background admission still rejects new requests from a disabled site.
    // An edit to another hostname must not close this page's shared subscription.
    void browser.runtime.sendMessage({ type: 'SITE_ACCESS' }).then(reply => {
      if (active && version === revision) listener(reply?.success && typeof reply.data?.enabled === 'boolean'
        ? reply.data : { enabled: false, hostname: null });
    }).catch(() => { if (active && version === revision) listener({ enabled: false, hostname: null }); });
  };
  const stop = storage.watch(SITE_SETTINGS_KEY, refresh);
  refresh();
  return () => { active = false; revision++; try { stop(); } catch { /* Context invalidated. */ } };
}
