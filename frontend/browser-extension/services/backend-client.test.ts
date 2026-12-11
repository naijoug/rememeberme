import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiOrigin, BackendClient, type Connection } from './backend-client';
const disk = vi.hoisted(() => ({ value: undefined as unknown, legacy: undefined as unknown, failWrite: false, failRemoval: false }));
vi.mock('wxt/utils/storage', () => ({ storage: {
  getItem: async () => structuredClone(disk.legacy),
  removeItem: async () => {
    if (disk.failRemoval) { disk.failRemoval = false; throw new Error('Synthetic removal failure'); }
    disk.legacy = undefined;
  },
} }));
vi.mock('./vocabulary-db', () => ({ VocabularyDB: class {
  async initialize(_key: string, value: unknown) {
    if (disk.value === undefined) await this.write(_key, value);
    return structuredClone(disk.value);
  }
  async write(_key: string, value: unknown) {
    if (disk.failWrite) { disk.failWrite = false; throw new Error('Synthetic disk failure'); }
    disk.value = structuredClone(value);
  }
} }));
const pair = () => ({
  userId: 'synthetic-user', deviceId: 'synthetic-device', accessToken: 'a'.repeat(43),
  refreshToken: 'b'.repeat(43), accessExpiresAtMs: Date.now() - 1, refreshExpiresAtMs: Date.now() + 86_400_000,
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
beforeEach(() => { disk.value = { origin: 'https://api.example.test', credentials: pair() }; disk.failWrite = false; disk.legacy = undefined; disk.failRemoval = false; });
afterEach(() => vi.unstubAllGlobals());

it('shares refresh, scopes bearer credentials to the configured origin and sends exact frozen bytes', async () => {
  const updated = { ...pair(), accessToken: 'c'.repeat(43), refreshToken: 'd'.repeat(43), accessExpiresAtMs: Date.now() + 900_000 };
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async url => String(url).endsWith('/auth/refresh') ? reply(updated) : reply({ ok: true }));
  vi.stubGlobal('fetch', fetch);
  const client = new BackendClient(), frozen = '{"kind":"synthetic", "operationId":"literal"}';
  await Promise.all([client.request('/api/v1/me'), client.request('/api/v1/sync/operations', 'POST', undefined, 'epoch', frozen)]);
  expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  const [, init] = fetch.mock.calls.find(([url]) => String(url).endsWith('/sync/operations'))!;
  expect(init?.body).toBe(frozen);
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + updated.accessToken);
  expect(new Headers(init?.headers).get('X-Sync-Epoch')).toBe('epoch');
  expect(fetch.mock.calls.every(([url]) => String(url).startsWith('https://api.example.test/'))).toBe(true);
});

it('retries saving a completed refresh instead of consuming the spent refresh token again', async () => {
  const updated = { ...pair(), accessExpiresAtMs: Date.now() + 900_000, refreshToken: 'd'.repeat(43) };
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async url => String(url).endsWith('/auth/refresh') ? (disk.failWrite = true, reply(updated)) : reply({ ok: true }));
  vi.stubGlobal('fetch', fetch);
  const client = new BackendClient();
  await expect(client.request('/api/v1/me')).rejects.toThrow('disk failure');
  await expect(client.request('/api/v1/me')).resolves.toEqual({ ok: true });
  expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  expect((disk.value as Connection).credentials.refreshToken).toBe(updated.refreshToken);
});

it('disconnects while offline and rejects a late refresh without saving credentials again', async () => {
  let release!: (value: Response) => void;
  const gate = new Promise<Response>(resolve => { release = resolve; });
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(url => String(url).endsWith('/auth/refresh') ? gate : Promise.reject(new TypeError('Synthetic offline')));
  vi.stubGlobal('fetch', fetch);
  const client = new BackendClient();
  const request = client.request('/api/v1/me');
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  await client.disconnect();
  release(reply({ ...pair(), accessExpiresAtMs: Date.now() + 900_000 }));
  await expect(request).rejects.toThrow('connection changed');
  expect(disk.value).toBeNull(); expect(await client.current()).toBeUndefined();
});

it('validates PKCE and the exact browser callback before exchanging a one-time code', async () => {
  disk.value = undefined;
  const callback = 'https://synthetic.chromiumapp.org/auth/callback';
  vi.stubGlobal('browser', { identity: {
    getRedirectURL: () => callback,
    launchWebAuthFlow: vi.fn().mockImplementation(async ({ url }: { url: string }) => {
      const start = new URL(url);
      expect(start.pathname).toBe('/auth/extension/start');
      expect(start.searchParams.get('challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
      return callback + '?state=' + start.searchParams.get('state') + '&code=' + 'e'.repeat(43);
    }),
  } });
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async url => String(url).endsWith('/capabilities')
    ? reply({ authCapabilities: ['refresh-retry-v1', 'refresh-logout-v1'] })
    : reply({ ...pair(), accessExpiresAtMs: Date.now() + 900_000 }));
  vi.stubGlobal('fetch', fetch);
  await new BackendClient().signIn('https://api.example.test');
  const body = JSON.parse(String(fetch.mock.calls.find(([url]) => String(url).endsWith('/auth/exchange'))![1]?.body));
  expect(body.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect((disk.value as Connection).origin).toBe('https://api.example.test');
  expect(() => apiOrigin('https://attacker:password@api.example.test')).toThrow();
});

it.each([true, false])('validates the state before displaying a provider outage (match=%s)', async matches => {
  const callback = 'https://synthetic.chromiumapp.org/auth/callback';
  vi.stubGlobal('browser', { identity: { getRedirectURL: () => callback,
    launchWebAuthFlow: async ({ url }: { url: string }) => callback + '?state='
      + (matches ? new URL(url).searchParams.get('state') : 'wrong') + '&error=temporarily_unavailable' } });
  const fetch = vi.fn().mockResolvedValue(reply({ authCapabilities: ['refresh-retry-v1', 'refresh-logout-v1'] }));
  vi.stubGlobal('fetch', fetch);
  await expect(new BackendClient().signIn('https://api.example.test')).rejects.toThrow(matches ? 'reach GitHub' : 'Invalid sign-in callback');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('persists the rotation intent before I/O and retries identical bytes after a response loss and restart', async () => {
  const updated = { ...pair(), accessToken: 'c'.repeat(43), refreshToken: 'd'.repeat(43), accessExpiresAtMs: Date.now() + 900_000 };
  const bodies: string[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (url, init) => {
    if (!String(url).endsWith('/auth/refresh')) return reply({ ok: true });
    const body = JSON.parse(String(init?.body));
    expect((disk.value as Connection).refreshRequestId).toBe(body.requestId);
    bodies.push(String(init?.body));
    if (bodies.length === 1) throw new TypeError('Committed response lost');
    return reply(updated);
  });
  vi.stubGlobal('fetch', fetch);
  await expect(new BackendClient().request('/api/v1/me')).rejects.toThrow('response lost');
  await expect(new BackendClient().request('/api/v1/me')).resolves.toEqual({ ok: true });
  expect(bodies).toHaveLength(2); expect(bodies[1]).toBe(bodies[0]);
  expect((disk.value as Connection).refreshRequestId).toBeUndefined();
});

it('does not spend a refresh token if saving its intent fails', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch); disk.failWrite = true;
  await expect(new BackendClient().request('/api/v1/me')).rejects.toThrow('disk failure');
  expect(fetch).not.toHaveBeenCalled();
});

it('recovers after a crash between receiving a refresh and saving its credentials', async () => {
  const updated = { ...pair(), accessToken: 'c'.repeat(43), refreshToken: 'd'.repeat(43), accessExpiresAtMs: Date.now() + 900_000 };
  const bodies: string[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>().mockImplementation(async (url, init) => {
    if (!String(url).endsWith('/auth/refresh')) return reply({ ok: true });
    bodies.push(String(init?.body));
    if (bodies.length === 1) disk.failWrite = true;
    return reply(updated);
  }));
  await expect(new BackendClient().request('/api/v1/me')).rejects.toThrow('disk failure');
  expect((disk.value as Connection).credentials.refreshToken).toBe(pair().refreshToken);
  await expect(new BackendClient().request('/api/v1/me')).resolves.toEqual({ ok: true });
  expect(bodies[1]).toBe(bodies[0]);
  expect((disk.value as Connection).credentials.refreshToken).toBe(updated.refreshToken);
});

it('logs out using the refresh token even when access has expired and reports offline revocation failure', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(reply({ loggedOut: true }));
  vi.stubGlobal('fetch', fetch);
  expect(await new BackendClient().disconnect()).toBe(true);
  const init = fetch.mock.calls[0][1]!;
  expect(JSON.parse(String(init.body))).toEqual({ refreshToken: pair().refreshToken });
  expect(new Headers(init.headers).has('Authorization')).toBe(false);
  expect(disk.value).toBeNull();
  disk.value = { origin: 'https://api.example.test', credentials: pair() };
  fetch.mockRejectedValue(new TypeError('offline'));
  expect(await new BackendClient().disconnect()).toBe(false);
  expect(disk.value).toBeNull();
});

it('blocks sign-in before launching OAuth when the server lacks safe session support', async () => {
  disk.value = undefined;
  const launch = vi.fn(); vi.stubGlobal('browser', { identity: { launchWebAuthFlow: launch } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ apiVersion: 1 })));
  await expect(new BackendClient().signIn('https://api.example.test')).rejects.toThrow('server update');
  expect(launch).not.toHaveBeenCalled(); expect(disk.value).toBeNull();
});

it('keeps the old session until its private copy commits and retries interrupted cleanup', async () => {
  disk.legacy = disk.value;
  disk.value = undefined;
  disk.failWrite = true;
  const client = new BackendClient();
  await expect(client.current()).rejects.toThrow('disk failure');
  expect(disk.legacy).toBeDefined();
  disk.failRemoval = true;
  await expect(client.current()).rejects.toThrow('removal failure');
  expect(disk.value).toEqual(disk.legacy);
  await expect(client.current()).resolves.toEqual(disk.value);
  expect(disk.legacy).toBeUndefined();
});

it('does not revive an old local token over a private logged-out session', async () => {
  disk.legacy = disk.value;
  disk.value = null;
  expect(await new BackendClient().current()).toBeUndefined();
  expect(disk.legacy).toBeUndefined();
});
