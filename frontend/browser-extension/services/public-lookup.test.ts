import { afterEach, expect, it, vi } from 'vitest';
import { PublicLookupClient, TRANSLATION_FIRST_ATTEMPT_MS, TRANSLATION_REQUEST_BUDGET_MS } from './public-lookup';
it('sends only public lookup requests with no credentials and handles rate limits and body bounds', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ definition: {} }), { headers: { 'Content-Type': 'application/json' } }))
    .mockResolvedValueOnce(new Response('{}', { status: 429, headers: { 'Content-Type': 'application/json' } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ text: 'x'.repeat(256 * 1024) }), { headers: { 'Content-Type': 'application/json' } }));
  const client = new PublicLookupClient('https://api.example.test', fetcher);
  await client.request('/api/v1/public/lookup/dictionary', 'POST', { word: 'synthetic' });
  expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  expect(fetcher.mock.calls[0][1]?.headers).not.toHaveProperty('Authorization');
  await expect(client.request('/api/v1/me', 'POST', {})).rejects.toThrow('Invalid lookup');
  await expect(client.request('/api/v1/public/lookup/translation', 'POST', { word: 'synthetic' })).rejects.toThrow(/Too many lookups/);
  await expect(client.request('/api/v1/public/lookup/dictionary', 'POST', { word: 'synthetic' })).rejects.toThrow(/too large/);
});

const translationPath = '/api/v1/public/lookup/translation';
const input = { word: 'synthetic', target: 'zh-CN' };
const success = () => new Response(JSON.stringify({ translation: { text: '合成', source: 'magpie', target: 'zh-CN' } }), { headers: { 'Content-Type': 'application/json' } });
afterEach(() => vi.useRealTimers());

it('recovers a first network failure automatically with exactly the same read-only body', async () => {
  const fetcher = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockImplementation(async () => success());
  const result = await new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  expect(result).toMatchObject({ translation: { source: 'magpie' } });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[0][1]?.body).toBe(fetcher.mock.calls[1][1]?.body);
  expect(fetcher.mock.calls.every(([url]) => String(url).endsWith(translationPath))).toBe(true);
});

it.each(['headers', 'body'])('recovers a stalled first %s inside one lookup and cancels the abandoned attempt', async phase => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(async () => phase === 'headers' ? new Promise(() => {})
    : new Response(new ReadableStream({ cancel }), { headers: { 'Content-Type': 'application/json' } }))
    .mockImplementation(async () => success());
  const result = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  const check = expect(result).resolves.toMatchObject({ translation: { source: 'magpie' } });
  await vi.advanceTimersByTimeAsync(TRANSLATION_FIRST_ATTEMPT_MS); await check;
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
  if (phase === 'body') expect(cancel).toHaveBeenCalledOnce();
});

it('bounds two stalled attempts by one total deadline and reports a readable error', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
  const result = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  const check = expect(result).rejects.toThrow('Chinese translation timed out. Please try again.');
  await vi.advanceTimersByTimeAsync(TRANSLATION_REQUEST_BUDGET_MS); await check;
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls.every(([, init]) => init?.signal?.aborted)).toBe(true);
});

it.each([400, 401, 403, 404, 429])('does not retry HTTP %s', async status => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response('{}', { status }));
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input)).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledOnce();
});

it.each([502, 503, 504])('retries transient HTTP %s only once', async status => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response('upstream unavailable', { status }));
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input)).rejects.toThrow('unavailable');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('does not retry malformed JSON, oversized bodies or dictionary failures', async () => {
  for (const body of ['{invalid', JSON.stringify({ text: 'x'.repeat(256 * 1024) })]) {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledOnce();
  }
  const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request('/api/v1/public/lookup/dictionary', 'POST', { word: 'synthetic' })).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledOnce();
});

it('discards and cancels a late first response after recovery', async () => {
  vi.useFakeTimers();
  let resolveFirst!: (response: Response) => void;
  const cancel = vi.fn();
  const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; })).mockImplementation(async () => success());
  const result = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  await vi.advanceTimersByTimeAsync(TRANSLATION_FIRST_ATTEMPT_MS);
  expect(await result).toMatchObject({ translation: { source: 'magpie' } });
  resolveFirst(new Response(new ReadableStream({ cancel }), { headers: { 'Content-Type': 'application/json' } }));
  await vi.advanceTimersByTimeAsync(1);
  expect(cancel).toHaveBeenCalledOnce();
});

it('cancels a stalled dictionary request within its own service budget without translation retries', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
  const result = new PublicLookupClient('https://api.example.test', fetcher).request('/api/v1/public/lookup/dictionary', 'POST', { word: 'synthetic' });
  const check = expect(result).rejects.toThrow('Dictionary lookup timed out.');
  await vi.advanceTimersByTimeAsync(8_000); await check;
  expect(fetcher).toHaveBeenCalledOnce(); expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
});

it('does not retry user cancellation before the first timeout or during a retry attempt', async () => {
  vi.useFakeTimers();
  for (const cancelAt of [TRANSLATION_FIRST_ATTEMPT_MS - 1, TRANSLATION_FIRST_ATTEMPT_MS + 1]) {
    const controller = new AbortController();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
    const promise = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input, controller.signal);
    const check = expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    await vi.advanceTimersByTimeAsync(cancelAt); controller.abort(); await check;
    const count = fetcher.mock.calls.length; await vi.advanceTimersByTimeAsync(30_000);
    expect(fetcher).toHaveBeenCalledTimes(count); expect(count).toBe(cancelAt < TRANSLATION_FIRST_ATTEMPT_MS ? 1 : 2);
    expect(fetcher.mock.calls.every(([, options]) => options?.signal?.aborted)).toBe(true);
  }
});

it.each([502, 503, 504])('honors retryable:false in HTTP %s without displaying upstream text', async status => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({
    error: { code: 'TRANSLATION_INVALID_RESPONSE', retryable: false, message: '<script>untrusted</script>' },
  }), { status, headers: { 'Content-Type': 'application/json' } }));
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input))
    .rejects.toThrow('Lookup service is unavailable. Please try again.');
  expect(fetcher).toHaveBeenCalledOnce();
});

it.each([true, undefined])('retains one retry for eligible errors with retryable=%s', async retryable => {
  const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(async () => new Response(JSON.stringify({ error: { retryable } }),
    { status: 503, headers: { 'Content-Type': 'application/json' } })).mockImplementation(async () => success());
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input)).resolves.toHaveProperty('translation');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('never lets retryable:true override HTTP 429 and does not retry malformed or oversized error JSON', async () => {
  for (const [status, body] of [[429, JSON.stringify({ error: { retryable: true } })], [502, '{invalid'],
    [503, JSON.stringify({ error: { retryable: true }, padding: 'x'.repeat(8 * 1024) })]] as const) {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(body, { status, headers: { 'Content-Type': 'application/json' } }));
    await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledOnce();
  }
});

it('bounds a stalled structured error body and cancels its stream before recovery', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(async () => new Response(new ReadableStream({ cancel }),
    { status: 502, headers: { 'Content-Type': 'application/json' } })).mockImplementation(async () => success());
  const request = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  await vi.advanceTimersByTimeAsync(TRANSLATION_FIRST_ATTEMPT_MS);
  expect(await request).toHaveProperty('translation'); expect(cancel).toHaveBeenCalledOnce();
});

it('allows the full seven-second provider chain without a speculative retry', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(success()), 7_000)));
  const request = new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input);
  await vi.advanceTimersByTimeAsync(7_000);
  expect(await request).toHaveProperty('translation'); expect(fetcher).toHaveBeenCalledOnce();
});
it('checks cancellation again between a retryable failure and the next attempt', async () => {
  const controller = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => { controller.abort(); throw new TypeError('network'); });
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request(translationPath, 'POST', input, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetcher).toHaveBeenCalledOnce();
});

it('does not automatically retry an explanation or capability request', async () => {
  const fetcher=vi.fn<typeof fetch>().mockRejectedValue(new TypeError('network'));
  const client=new PublicLookupClient('https://api.example.test',fetcher);
  await expect(client.request('/api/v1/public/lookup/context-explanation','POST',{schemaVersion:1,word:'bank',context:'A bank.',target:'zh-CN'})).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledOnce();
  await expect(client.request('/api/v1/public/lookup/capabilities','GET',undefined)).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each([
  ['EXPLANATION_BUSY', 'Sentence explanation is busy. Please try again shortly.'],
  ['EXPLANATION_PROVIDER_BUSY', 'The explanation provider is busy. Please try again later.'],
])('shows a fixed explanation busy message for %s without resending the sentence', async (code, message) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ error: { code, retryable: true, message: 'untrusted' } }),
    { status: 503, headers: { 'Content-Type': 'application/json' } }));
  await expect(new PublicLookupClient('https://api.example.test', fetcher).request('/api/v1/public/lookup/context-explanation', 'POST', {})).rejects.toThrow(message);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
