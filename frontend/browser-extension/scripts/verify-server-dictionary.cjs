// Extracted production ZIP, disposable profile and database, real loopback gateway/bridge/Node chain.
// The browser's only transport substitution redirects the configured lookup origin to this fixture.
const { chromium } = require(process.env.REMEMBERME_PLAYWRIGHT_PATH || 'playwright');
const { createServer } = require('node:http');
const { createHash } = require('node:crypto');
const { mkdtemp, mkdir, readFile, writeFile, rm, access } = require('node:fs/promises');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), backend = path.resolve(root, '../../backend');
const output = path.join(root, '.qa/server-dictionary');
const { build } = require(path.join(backend, 'node_modules/esbuild'));
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const poll = async (fn, label, attempts = 150) => { for (let i = 0; i < attempts; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('Timeout: ' + label); };
(async () => {
  await mkdir(output, { recursive: true });
  const temp = await mkdtemp(path.join(os.tmpdir(), 'rememberme-server-dictionary-'));
  const extension = path.join(temp, 'extension'), profile = path.join(temp, 'profile');
  await mkdir(extension); await mkdir(profile);
  const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  execFileSync('unzip', ['-q', path.join(root, `.output/remember-me-${version}-chrome.zip`), '-d', extension]);
  await build({ entryPoints: [path.join(backend, 'lookup-gateway/index.ts')], bundle: true, platform: 'node', format: 'esm', outfile: path.join(temp, 'gateway.mjs') });
  const { default: gateway } = await import(pathToFileURL(path.join(temp, 'gateway.mjs')));
  const { app, createRuntime, WindowLimiter } = await import(pathToFileURL(path.join(backend, '.build/library.mjs')));
  const { createLookupBridge } = await import(pathToFileURL(path.join(backend, 'scripts/lookup-bridge.mjs')));
  const runtime = createRuntime({ databasePath: path.join(temp, 'fixture.sqlite'), migrations: path.join(backend, 'migrations'), publicDirectory: path.join(backend, 'public'),
    configuration: { ENVIRONMENT: 'local', PUBLIC_ORIGIN: 'http://127.0.0.1:8787', MYMEMORY_ENABLED: 'false' } });
  runtime.LOOKUP_LIMIT = new WindowLimiter(10000);
  const bridge = createLookupBridge({ fetcher: (url, init) => app.fetch(new Request(url, init), runtime) });
  const bridgeURL = await listen(bridge);
  const requests = [], checks = []; let context;
  const server = createServer(async (req, res) => {
    try {
      if (!req.url.startsWith('/api/')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<html><title>Dictionary migration fixture</title><body><h1>Dictionary migration</h1><p>A clever <span id="word">trick</span> helps us remember.</p></body></html>'); return; }
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      requests.push({ path: req.url, body: chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null });
      const response = await gateway.fetch(new Request('https://lookup.fixture.test' + req.url, { method: req.method, headers: req.headers,
        ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) }), {
        LOOKUP_RATE: { limit: async () => ({ success: true }) },
        LOOKUP_SERVICE: { fetch: (url, init) => fetch(bridgeURL + new URL(url).pathname, init) },
      });
      res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) { res.writeHead(500); res.end(JSON.stringify({ error: { code: 'FIXTURE_FAILED' } })); console.error(error); }
  });
  const url = await listen(server);
  const origin = (await readFile(path.join(root, 'config/backend.ts'), 'utf8')).match(/LOOKUP_SERVICE_ORIGIN\s*=\s*'([^']+)'/)[1];
  let popup, worker, id;
  async function launch() {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', viewport: { width: 1100, height: 800 },
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, ...(process.env.REMEMBERME_REVIEW_PORT ? [`--remote-debugging-port=${process.env.REMEMBERME_REVIEW_PORT}`] : [])] });
    await context.route(/^https?:\/\//, route => route.request().url().startsWith(url) || route.request().url().startsWith(bridgeURL) ? route.continue() : route.abort());
    worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    id = new URL(worker.url()).hostname; runtime.CLIENT_ORIGINS = `chrome-extension://${id}`;
    await worker.evaluate(({ origin, local }) => {
      const original = globalThis.fetch;
      globalThis.fixtureOffline = false; globalThis.fixtureAttempts = [];
      globalThis.fetch = (input, init) => {
        const address = typeof input === 'string' ? input : input.url;
        globalThis.fixtureAttempts.push(address);
        if (!address.startsWith(origin)) return Promise.reject(new TypeError('External traffic blocked by fixture'));
        if (globalThis.fixtureOffline) return Promise.reject(new TypeError('Offline fixture'));
        return original(local + address.slice(origin.length), init);
      };
    }, { origin, local: url });
    popup = await context.newPage(); await popup.goto(`chrome-extension://${id}/popup.html`);
  }
  const send = async message => {
    const response = await popup.evaluate(message => chrome.runtime.sendMessage(message), message);
    assert.equal(response.success, true, response.error); return response.data;
  };
  try {
    await launch();
    const expected = await runtime.DICTIONARY_ASSETS.entry('trick');
    const before = requests.filter(r => r.path.endsWith('/entry')).length;
    const [definition, translation, phonetics] = await Promise.all(['GET_DEFINITION', 'GET_TRANSLATION', 'GET_PHONETICS'].map(type => send({ type, word: 'trick' })));
    assert.deepEqual(definition, expected.definition.data); assert.deepEqual(translation, expected.translation.data); assert.deepEqual(phonetics, expected.phonetics.data);
    assert.equal(requests.filter(r => r.path.endsWith('/entry')).length - before, 1);
    assert.ok(requests.every(r => !r.path.endsWith('/dictionary') && !r.path.endsWith('/translation')));
    checks.push('One cold entry request serves English, Chinese and exact IPA through real gateway, bridge and Node; no provider request.');
    const catalog = await send({ type: 'LOOKUP_CATALOG' }); assert.equal(catalog.entries, 15434); assert.equal(catalog.categories.length, 6);
    const cached = await send({ type: 'LOOKUP_CACHE_ONLY', word: 'trick' }); assert.deepEqual(cached.phonetics, phonetics);
    const words = [{ word: 'trick', count: 2.5, createdAt: 1, updatedAt: 2, history: [{ timestamp: 2, context: '<img src=x> synthetic fixture', url: 'javascript:fixture', definition }] }];
    await send({ type: 'IMPORT_DATA', jsonData: JSON.stringify(words) }); const baseline = await send({ type: 'EXPORT_DATA' });
    const article = await context.newPage(); await article.goto(url + '/article'); await article.locator('#word').dblclick();
    const cdp = await context.newCDPSession(article);
    const text = async () => {
      const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
      const visit = n => (n.nodeType === 3 ? n.nodeValue : '') + [...n.children || [], ...n.shadowRoots || []].map(visit).join(' ');
      return visit(root);
    };
    await poll(async () => (await text()).includes(translation.text.split('；')[0].slice(3, 10)), 'bilingual selection card');
    await article.screenshot({ path: path.join(output, 'selection.png') }); await cdp.detach();
    checks.push('Closed-shadow selection card renders the server result; synthetic imports preserve fractional counts and unsafe source text.');
    await worker.evaluate(() => { globalThis.fixtureOffline = true; });
    const count = requests.length;
    assert.deepEqual(await send({ type: 'GET_DEFINITION', word: 'trick' }), definition);
    await context.close(); context = undefined;
    await launch(); await worker.evaluate(() => { globalThis.fixtureOffline = true; });
    assert.deepEqual(await send({ type: 'GET_PHONETICS', word: 'trick' }), phonetics);
    assert.equal(await send({ type: 'EXPORT_DATA' }), baseline);
    checks.push('Cache survives a real browser process restart; offline lookup and vocabulary exports preserve data.');
    const attempted = await worker.evaluate(() => globalThis.fixtureAttempts.length);
    const practice = await context.newPage(); await practice.goto(`chrome-extension://${id}/practice.html`);
    await practice.getByRole('heading', { name: '准备好听写了吗？' }).waitFor();
    await practice.bringToFront(); await practice.keyboard.press('Enter');
    await poll(() => practice.getByLabel('输入拼写', { exact: true }).isEnabled(), 'practice input');
    await practice.getByLabel('输入拼写', { exact: true }).pressSequentially('trick');
    await poll(async () => !await practice.getByLabel('输入拼写', { exact: true }).count(), 'practice completion');
    assert.equal(await worker.evaluate(() => globalThis.fixtureAttempts.length), attempted);
    assert.equal(await send({ type: 'EXPORT_DATA' }), baseline); assert.equal(requests.length, count);
    await practice.screenshot({ path: path.join(output, 'practice.png') });
    checks.push('Offline practice completes using cached IPA and saved meanings, with no lookup request and unchanged export.');
    const unknown = await popup.evaluate(() => chrome.runtime.sendMessage({ type: 'GET_PHONETICS', word: 'uncachedfixture' }));
    assert.equal(unknown.success, false);
    checks.push('An uncached offline word reports an error rather than a fabricated pronunciation.');
    const result = { version, archiveSha256: createHash('sha256').update(await readFile(path.join(root, `.output/remember-me-${version}-chrome.zip`))).digest('hex'), bundleVersion: catalog.bundleVersion, checks, requests, browser: context.browser().version(),
      limitations: ['Local complete transport chain with a test-only origin redirect; not a production deployment or live-provider acceptance.', 'Disposable profile only; no real vocabulary accessed.'] };
    await writeFile(path.join(output, 'acceptance.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    if (process.env.REMEMBERME_REVIEW_PORT) {
      await popup.bringToFront(); await popup.reload();
      await writeFile(path.join(output, 'review-ready.json'), JSON.stringify({ port: process.env.REMEMBERME_REVIEW_PORT, id, popup: popup.url() }));
      await poll(async () => { try { await access(path.join(output, 'review-done')); return true; } catch { return false; } }, 'visual review', 1200);
    }
  } finally {
    await context?.close(); runtime.DB.close();
    await new Promise(resolve => server.close(resolve)); await new Promise(resolve => bridge.close(resolve));
    await rm(temp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
