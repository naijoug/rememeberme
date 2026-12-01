import { afterEach, expect, it, vi } from 'vitest';
import gateway from '../lookup-gateway';
import { ENTRY_PATH, CATALOG_PATH } from '../../contracts/dictionary-lookup';
const extension = 'chrome-extension://' + 'a'.repeat(32);
afterEach(() => vi.unstubAllGlobals());
function fixture() {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ translation: { text: '合成释义', target: 'zh-CN', source: 'hermes' } }),
    { headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'private' } }));
  const limit = vi.fn().mockResolvedValue({ success: true });
  const env = { LOOKUP_SERVICE: { fetch }, LOOKUP_RATE: { limit }, ASSETS: { fetch: vi.fn() } } as unknown as Env;
  const call = (path: string, body: unknown = { word: 'synthetic', target: 'zh-CN' }, origin: string | undefined = extension) => gateway.fetch(new Request('https://lookup.example.test' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}),
      Authorization: 'Bearer synthetic-private', Cookie: 'private', 'CF-Connecting-IP': '192.0.2.1', 'X-Forwarded-For': 'spoof' }, body: JSON.stringify(body),
  }), env);
  return { fetch, limit, env, call };
}
it('routes own entries directly and permits the bounded catalog without contacting a third party', async () => {
  const { fetch, env, call } = fixture();
  const provider = vi.fn().mockRejectedValue(new Error('No third party')); vi.stubGlobal('fetch', provider);
  fetch.mockImplementation(async () => new Response(JSON.stringify({ fixture: 'x'.repeat(300_000) }), { headers: { 'Content-Type': 'application/json' } }));
  const catalog = await gateway.fetch(new Request('https://lookup.example.test' + CATALOG_PATH), env);
  expect(catalog.status).toBe(200); expect((await catalog.text()).length).toBeGreaterThan(256 * 1024);
  fetch.mockImplementation(async () => Response.json({ schemaVersion: 1 }));
  expect((await call(ENTRY_PATH)).status).toBe(200); expect(provider).not.toHaveBeenCalled();
  expect((await call(ENTRY_PATH, { word: 'x'.repeat(81), target: 'zh-CN' })).status).toBe(400);
  const preflight = await gateway.fetch(new Request('https://lookup.example.test' + CATALOG_PATH, { method: 'OPTIONS',
    headers: { Origin: extension, 'Access-Control-Request-Method': 'GET' } }), env);
  expect(preflight.status).toBe(204); expect(preflight.headers.get('Access-Control-Allow-Methods')).toBe('GET,OPTIONS');
  fetch.mockImplementation(async () => new Response('x'.repeat(1024 * 1024 + 1), { headers: { 'Content-Type': 'application/json' } }));
  expect((await gateway.fetch(new Request('https://lookup.example.test' + CATALOG_PATH), env)).status).toBe(503);
});
it('propagates entry cancellation to the internal service', async () => {
  const { fetch, env } = fixture(), controller = new AbortController();
  let upstream: AbortSignal | undefined;
  fetch.mockImplementation(async (_url, init) => {
    upstream = init.signal;
    return new Promise((_resolve, reject) => upstream!.addEventListener('abort', () => reject(new Error('cancelled')), { once: true }));
  });
  const pending = gateway.fetch(new Request('https://lookup.example.test' + ENTRY_PATH, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word: 'trick', target: 'zh-CN' }), signal: controller.signal }), env);
  await vi.waitFor(() => expect(upstream).toBeDefined()); controller.abort();
  expect((await pending).status).toBe(503); expect(upstream!.aborted).toBe(true);
});
it('accepts public extension lookups across installation identities while excluding credentials and private paths', async () => {
  const { fetch, limit, call } = fixture();
  const response = await call('/api/v1/public/lookup/translation');
  expect(response.status).toBe(200); expect(response.headers.get('Access-Control-Allow-Origin')).toBe(extension);
  expect(response.headers.get('Set-Cookie')).toBeNull();
  expect(limit).toHaveBeenCalledExactlyOnceWith({ key: '192.0.2.1' });
  const [url, init] = fetch.mock.calls[0];
  expect(url).toBe('http://rememberme-lookup.internal:8788/api/v1/public/lookup/translation');
  expect(init.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' });
  expect(init.redirect).toBe('manual');
  for (const path of ['/api/v1/me', '/api/v1/sync/operations', '/auth/github/callback', '/api/v1/public/lookup/translation?url=private']) expect((await call(path)).status).toBe(404);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('validates word-only payloads, origin syntax, request size and edge quota before using the private service', async () => {
  const { fetch, limit, call } = fixture();
  expect((await call('/api/v1/public/lookup/translation', { word: 'synthetic', target: 'zh-CN', context: 'private' })).status).toBe(400);
  expect((await call('/api/v1/public/lookup/translation', { word: 'two words', target: 'zh-CN' })).status).toBe(400);
  expect((await call('/api/v1/public/lookup/translation', { word: 'synthetic', target: 'zh-CN' }, 'https://untrusted.example.test')).status).toBe(403);
  expect((await call('/api/v1/public/lookup/translation', { word: 'x'.repeat(4096), target: 'zh-CN' })).status).toBe(413);
  limit.mockResolvedValue({ success: false });
  expect((await call('/api/v1/public/lookup/translation')).status).toBe(429);
  expect(fetch).not.toHaveBeenCalled();
});
it('preserves public failure CORS and excludes authorization from preflight', async () => {
  const { fetch, env } = fixture();
  fetch.mockRejectedValue(new Error('private transport detail'));
  const request = new Request('https://lookup.example.test/api/v1/public/lookup/translation', { method: 'OPTIONS', headers: {
    Origin: extension, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'Authorization',
  } });
  expect((await gateway.fetch(request, env)).status).toBe(403); expect(fetch).not.toHaveBeenCalled();
  request.headers.set('Access-Control-Request-Headers', 'Content-Type');
  expect((await gateway.fetch(request, env)).status).toBe(204);
});
it('uses fixed edge dictionary egress and validates data before recovering through the private service', async () => {
  const { fetch: privateFetch, call } = fixture();
  const definition = { word: 'curated', phonetics: [], meanings: [{ partOfSpeech: 'verb', definitions: [{ definition: '<b>Select</b> carefully.' }] }] };
  const remote = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify([definition]), { headers: { 'Content-Type': 'application/json' } }))
    .mockResolvedValueOnce(new Response('[]', { headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', remote);
  const response = await call('/api/v1/public/lookup/dictionary', { word: ' Curated ' });
  expect(await response.json()).toEqual({ definition: { ...definition, source: 'dictionary-api' } });
  expect(remote.mock.calls[0][0]).toBe('https://api.dictionaryapi.dev/api/v2/entries/en/curated');
  expect(remote.mock.calls[0][1].redirect).toBe('manual');
  expect(privateFetch).not.toHaveBeenCalled();
  await call('/api/v1/public/lookup/dictionary', { word: 'curated' });
  expect(privateFetch).toHaveBeenCalledTimes(1);
});

it('routes context explanations and capability GET with separate body/method policies', async () => {
  const { fetch, env, call } = fixture();
  const explain = '/api/v1/public/lookup/context-explanation', capability = '/api/v1/public/lookup/capabilities';
  const body = { schemaVersion: 1, word: 'bank', context: '中'.repeat(1000), target: 'zh-CN' };
  expect((await call(explain, body)).status).toBe(200);
  expect((await call(explain, { ...body, url: 'private' })).status).toBe(400);
  expect((await call(explain, { ...body, context: 'x'.repeat(17000) })).status).toBe(413);
  expect((await call('/api/v1/public/lookup/translation', body)).status).toBe(413);
  expect((await gateway.fetch(new Request('https://lookup.example.test' + capability, { headers: { Origin: extension } }), env)).status).toBe(200);
  expect(fetch.mock.calls.at(-1)?.[1].method).toBe('GET');
  expect((await call(capability, {})).status).toBe(404);
  const preflight = new Request('https://lookup.example.test' + capability, { method: 'OPTIONS', headers: { Origin: extension, 'Access-Control-Request-Method': 'GET' } });
  expect((await gateway.fetch(preflight, env)).status).toBe(204);
  preflight.headers.set('Access-Control-Request-Headers', 'Authorization');
  expect((await gateway.fetch(preflight, env)).status).toBe(403);
});
