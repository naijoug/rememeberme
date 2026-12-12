// Synthetic extension -> real HTTP -> Node/SQLite. Never use an installed profile.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { app, createRuntime, MagpieTranslator, WindowLimiter, ServerDictionary, ServerTranslator, MyMemoryTranslator } from '../.build/library.mjs';

const backend = resolve(fileURLToPath(new URL('..', import.meta.url)));
const extension = resolve(backend, '../frontend/browser-extension');
createRequire(join(extension, 'package.json'))('fake-indexeddb/auto');
const nativeProbe = process.argv[2] && resolve(process.argv[2]);
const directory = await mkdtemp(join(tmpdir(), nativeProbe ? 'rememberme-native-sync-' : 'rememberme-browser-http-'));
const definition = { word: 'synthetic', phonetics: [], meanings: [] };
const reviewedDefinition = { ...definition, source: 'rememberme-dict',
  meanings: [{ partOfSpeech: 'adjective', definitions: [{ definition: 'A synthetic test meaning.', glossZh: '合成测试释义',
    example: 'This is a synthetic example.', exampleTranslation: '这是一个合成例句。', collocations: ['synthetic example'] }] }],
  translation: { text: '合成测试释义', target: 'zh-CN', source: 'magpie',
    dictionary: { id: 'rememberme-dict', version: 'b'.repeat(24), entryHash: 'a'.repeat(64), review: 'ai-assisted-v1' } } };
const legacy = [{ word: 'synthetic', count: 0.5, createdAt: 0.5, updatedAt: 1e100,
  history: Array.from({ length: 26 }, (_, index) => ({ timestamp: 26 - index, definition,
    context: 'Synthetic private context ' + index, url: 'https://example.test/private/' + index })) }];
const originalFetch = globalThis.fetch, originalNow = Date.now;
let clock = originalNow(), runtime, loss = true, refreshLoss = true;
const refreshBodies = [];
Date.now = () => clock;
const bodies = [];
const server = createServer(async (incoming, outgoing) => {
  try {
    const chunks = []; for await (const chunk of incoming) chunks.push(chunk);
    const body = Buffer.concat(chunks), headers = { ...incoming.headers };
    delete headers.host; delete headers.connection;
    const request = new Request(origin + incoming.url, { method: incoming.method, headers, ...(body.length ? { body } : {}) });
    const response = await app.fetch(request, runtime);
    if (incoming.url === '/api/v1/auth/refresh') {
      refreshBodies.push(body.toString());
      if (refreshLoss && response.ok) { refreshLoss = false; incoming.socket.destroy(); return; }
    }
    if (incoming.url === '/api/v1/sync/operations') {
      bodies.push(body.toString());
      if (loss && response.ok && JSON.parse(body).kind === 'seed') {
        loss = false; incoming.socket.destroy(); return;
      }
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500, { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ error: { code: 'SYNTHETIC_FIXTURE_FAILURE' } }));
  }
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
globalThis.fetch = (url, init) => {
  assert.equal(new URL(url).origin, origin, 'No outbound provider requests in this fixture');
  return originalFetch(url, init);
};
try {
  runtime = createRuntime({ databasePath: join(directory, 'fixture.sqlite'), migrations: join(backend, 'migrations'),
    publicDirectory: join(backend, 'public'), configuration: { PUBLIC_ORIGIN: origin, ENVIRONMENT: 'local' } });
  runtime.AUTH_LIMIT = new WindowLimiter(1000); runtime.API_LIMIT = new WindowLimiter(10_000);
  const magpie = new MagpieTranslator({ baseURL: 'http://127.0.0.1:3425/v1', key: 'synthetic-fixture-key',
    model: 'synthetic-model', fetch: async url => new Response(JSON.stringify(String(url).endsWith('/toolsets')
      ? [] : { choices: [{ finish_reason: 'stop', message: { content: '{"text":"合成释义"}' } }] }), { headers: { 'Content-Type': 'application/json' } }) });
  const providerJSON = value => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
  runtime.DICTIONARY = new ServerDictionary(async url => {
    assert.equal(String(url), 'https://api.dictionaryapi.dev/api/v2/entries/en/synthetic');
    return providerJSON([{ ...definition, meanings: [{ partOfSpeech: 'adjective', definitions: [{ definition: 'Artificial.' }] }] }]);
  });
  runtime.TRANSLATOR = new ServerTranslator(magpie, new MyMemoryTranslator(async url => {
    assert.equal(new URL(url).searchParams.get('q'), 'fallback');
    return providerJSON({ responseStatus: 200, responseData: { translatedText: '备用释义' } });
  }));
  const bundle = join(directory, 'browser.mjs');
  await build({ stdin: { contents: `
    export { BackendClient } from './services/backend-client';
    export { CloudVocabulary } from './services/cloud-vocabulary';
    export { VocabularyDB } from './services/vocabulary-db';
    export { DictionaryService } from './services/dictionary';
    export { PublicLookupClient } from './services/public-lookup';
    export { TranslationService } from './services/translation';
    export { MAX_BODY_BYTES, MAX_EVENTS } from '../../contracts/api-v1';
    export { fixtureDisk } from 'wxt/utils/storage';`, resolveDir: extension },
    outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'node22',
    define: { 'import.meta.env.DEV': 'true', 'import.meta.env.VITE_CONTEXT_EXPLANATION_ENABLED': '"false"' },
    plugins: [{ name: 'synthetic-extension-storage', setup(builder) {
      builder.onResolve({ filter: /^wxt\/utils\/storage$/ }, () => ({ path: 'fixture', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: `
        export const fixtureDisk = new Map();
        export const storage = {
          getItem: async key => structuredClone(fixtureDisk.get(key) ?? null),
          setItem: async (key, value) => { fixtureDisk.set(key, structuredClone(value)); },
          removeItem: async key => { fixtureDisk.delete(key); }
        };`, loader: 'js' }));
    } }] });
  await runtime.DB.prepare('INSERT INTO users(id,provider_id,login,sync_epoch,created_at) VALUES(?,?,?,?,?)')
    .bind('synthetic-user', 'synthetic-provider', 'Synthetic User', 'synthetic-epoch', 1).run();
  async function registerDevice(name, accessExpiresAtMs) {
    const deviceId = 'synthetic-device-' + name, accessToken = randomBytes(32).toString('base64url'), refreshToken = randomBytes(32).toString('base64url');
    const credentials = { userId: 'synthetic-user', deviceId, accessToken, refreshToken,
      accessExpiresAtMs, refreshExpiresAtMs: clock + 86_400_000 };
    const hash = value => createHash('sha256').update(value).digest('hex');
    await runtime.DB.prepare('INSERT INTO devices(user_id,id,name,created_at) VALUES(?,?,?,?)').bind('synthetic-user', deviceId, name, 1).run();
    await runtime.DB.prepare('INSERT INTO sessions(token_hash,user_id,device_id,refresh_hash,access_expires_at,refresh_expires_at) VALUES(?,?,?,?,?,?)')
      .bind(hash(accessToken), 'synthetic-user', deviceId, hash(refreshToken), credentials.accessExpiresAtMs, credentials.refreshExpiresAtMs).run();
    return credentials;
  }
  const devices = [];
  for (const name of ['A', 'B']) {
    const module = await import(pathToFileURL(bundle).href + '?device=' + name);
    const credentials = await registerDevice(name, clock - 1000);
    const { deviceId } = credentials;
    module.fixtureDisk.set('local:backendConnection', { origin, credentials });
    module.fixtureDisk.set('local:words', legacy);
    const sessions = new module.VocabularyDB('synthetic-session-' + deviceId);
    const client = new module.BackendClient(sessions), database = new module.VocabularyDB('synthetic-http-' + name + '-' + randomBytes(8).toString('hex'));
    devices.push({ module, client, sessions, database, repository: new module.CloudVocabulary(database, client) });
  }
  const [a, b] = devices;
  await assert.rejects(a.client.request('/api/v1/me'));
  assert.equal(a.module.fixtureDisk.has('local:backendConnection'), false, 'Old credentials removed after migration');
  a.client = new a.module.BackendClient(a.sessions);
  a.repository = new a.module.CloudVocabulary(a.database, a.client);
  const preview = await a.repository.previewLocalMigration();
  assert.equal(preview.displayName, 'Synthetic User'); assert.equal(preview.copy, 1);
  assert.equal(bodies.length, 0, 'Preview cannot upload vocabulary');
  await a.repository.confirmLocalMigration(preview.token);
  assert.equal(bodies.length, 0, 'Confirmation only stages changes with sync paused');
  assert.equal(refreshBodies[1], refreshBodies[0], 'Restart retries identical refresh bytes');
  await assert.rejects(a.repository.setEnabled(true));
  const first = bodies[0];
  clock += 31_000;
  a.repository = new a.module.CloudVocabulary(a.database, a.client);
  await a.repository.synchronize();
  assert.equal(bodies[1], first, 'Reopened extension retries exactly the committed request');
  assert.equal((await a.repository.getWord('synthetic')).count, 0.5);
  await b.repository.activateAccount();
  assert.equal((await b.repository.status()).enabled, true, 'Account activation enables sync without a second choice');
  assert.equal((await b.repository.getWord('synthetic')).history.length, 26);
  assert.deepEqual((await b.repository.getWord('synthetic')).history.map(row => row.timestamp), legacy[0].history.map(row => row.timestamp));
  await b.repository.saveWord('synthetic', reviewedDefinition, 'Another synthetic private source', 'https://example.test/private/new', 30);
  await b.repository.synchronize(); await a.repository.synchronize();
  assert.equal((await a.repository.getWord('synthetic')).count, 1.5);
  assert.equal((await a.repository.getWord('synthetic')).history.length, 27);
  assert.deepEqual((await a.repository.getWord('synthetic')).history.find(row => row.timestamp === 30).definition, reviewedDefinition);
  assert.deepEqual(JSON.parse(await a.repository.exportData()).find(row => row.word === 'synthetic').history.find(row => row.timestamp === 30).definition, reviewedDefinition);
  assert.equal((await a.repository.getWord('synthetic')).history[0].context, legacy[0].history[0].context);
  assert.ok(bodies.every(body => !body.includes('example.test/private') && !body.includes('private context')));
  const translation = await a.client.request('/api/v1/lookup/translation', 'POST', { word: 'synthetic', target: 'zh-CN' });
  assert.equal(translation.translation.source, 'magpie');
  const publicClient = new a.module.PublicLookupClient(origin, globalThis.fetch);
  const dictionary = new a.module.DictionaryService(async () => null, publicClient);
  assert.equal((await dictionary.getDefinition('synthetic')).source, 'dictionary-api');
  const translator = new a.module.TranslationService(publicClient);
  assert.equal((await translator.translate('synthetic')).source, 'magpie');
  const originalTranslate = magpie.translate.bind(magpie);
  magpie.translate = async word => {
    if (word === 'fallback') {
      // Return a real adapter provider error, so server policy performs the fallback.
      const unavailable = new MagpieTranslator({ baseURL: 'http://127.0.0.1:3425/v1', key: 'fixture', model: 'fixture',
        fetch: async () => new Response('', { status: 503 }) });
      return unavailable.translate(word);
    }
    return originalTranslate(word);
  };
  assert.equal((await translator.translate('fallback')).source, 'mymemory');
  await a.repository.resetCount('synthetic');
  await b.repository.saveWord('synthetic', definition, '', '', 31); await b.repository.synchronize();
  await assert.rejects(a.repository.synchronize(), /VERSION_CONFLICT/);
  assert.equal((await a.repository.status()).conflicts, 1);
  assert.equal((await b.repository.getWord('synthetic')).count, 2.5);
  await a.repository.archiveAndReloadCloud();
  const recovered = await a.repository.status();
  assert.equal(recovered.enabled, false); assert.equal(recovered.pending, 0);
  assert.equal(JSON.parse(await a.repository.exportArchive(recovered.archives[0].key))[0].count, 0);
  assert.equal((await a.repository.getWord('synthetic')).count, 2.5);
  if (nativeProbe) {
    await writeFile(join(directory, 'synthetic-fixture-only'), 'Local cross-client test');
    const word = 'synthetic-shared';
    const runProbe = promisify(execFile);
    async function native(device, action) {
      const config = join(directory, device, 'fixture.json');
      if (action === 'connect-empty') {
        const credentials = await registerDevice(device, clock + 900_000);
        await mkdir(join(directory, device));
        await writeFile(config, JSON.stringify({ format: 'rememberme-native-sync-fixture', origin, credentials }), { mode: 0o600 });
      }
      const result = await runProbe(nativeProbe, ['native-sync', config, action], { timeout: 90_000 });
      const state = JSON.parse(result.stdout);
      assert.equal(state.conflicts, 0);
      return state.entries.find(entry => entry.word === word);
    }
    await b.repository.saveWord(word, { ...definition, word }, 'Browser private sentence', '', 1000);
    await b.repository.synchronize();
    for (const device of ['Mac', 'iOS']) {
      const entry = await native(device, 'connect-empty');
      assert.equal(entry.count, 1);
      assert.equal(entry.historyCount, 1);
      assert.equal(entry.privateHistoryCount, 0);
    }
    await native('Mac', 'record');
    await native('Mac', 'sync');
    const phone = await native('iOS', 'sync');
    assert.equal(phone.count, 2);
    await native('iOS', 'reset');
    await native('iOS', 'sync');
    await b.repository.synchronize();
    const browserEntry = await b.repository.getWord(word);
    assert.equal(browserEntry.count, 0);
    assert.equal(browserEntry.history.length, 2);
    const mac = await native('Mac', 'sync');
    assert.equal(mac.count, 0);
    assert.equal(mac.historyCount, 2);
    console.log('Browser save, native pull/record, second native reset, browser and native readback passed.');
  }
  await runtime.DB.prepare('UPDATE users SET sync_epoch=? WHERE id=?').bind('restored-epoch', 'synthetic-user').run();
  await assert.rejects(b.repository.synchronize(), /server was restored/);
  assert.equal((await b.repository.status()).enabled, false);
  await b.repository.useLocal();
  assert.deepEqual(JSON.parse(await b.repository.exportData()), legacy);
  // Exercise both byte-bounded history planners against the actual HTTP body
  // reader and SQLite store, including multibyte definitions and later writes.
  for (const mode of ['copy', 'import']) {
    const word = 'large-' + mode;
    const large = [{ ...legacy[0], word, history: Array.from({ length: 25 }, (_, index) => ({
      timestamp: index + 1, context: 'Synthetic private context', url: 'https://example.test/private/large',
      definition: { ...definition, word, meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: '释'.repeat(12_000) }] }] },
    })) }];
    a.module.fixtureDisk.set('local:words', mode === 'copy' ? large : []);
    const repository = new a.module.CloudVocabulary(new a.module.VocabularyDB('synthetic-large-' + mode + '-' + randomBytes(8).toString('hex')), a.client);
    await repository.openAccount(mode === 'copy');
    if (mode === 'import') await repository.importData(JSON.stringify(large));
    const start = bodies.length;
    await repository.setEnabled(true);
    const sent = bodies.slice(start), chunks = sent.map(body => JSON.parse(body)).filter(operation => operation.kind === 'importHistory');
    assert.ok(chunks.length > 1, 'History must split before the actual byte ceiling');
    assert.ok(sent.every(body => Buffer.byteLength(body, 'utf8') <= a.module.MAX_BODY_BYTES));
    assert.ok(chunks.every(operation => operation.payload.events.length <= a.module.MAX_EVENTS));
    assert.deepEqual(chunks.flatMap(operation => operation.payload.events).map(event => event.timestamp), large[0].history.map(event => event.timestamp));
    const entry = await runtime.DB.prepare('SELECT id,count FROM vocabulary_entries WHERE user_id=? AND word=?').bind('synthetic-user', word).first();
    assert.equal(entry.count, large[0].count);
    assert.equal((await runtime.DB.prepare('SELECT count(*) AS n FROM encounters WHERE user_id=? AND entry_id=?').bind('synthetic-user', entry.id).first()).n, 25);
    await repository.resetCount(word); await repository.synchronize();
    assert.equal((await repository.getWord(word)).count, 0);
    assert.equal((await repository.getWord(word)).history.length, 25);
    assert.equal((await repository.status()).pending, 0);
    assert.equal((await repository.status()).conflicts, 0);
    assert.equal((await repository.status()).enabled, true);
  }
  assert.ok(bodies.every(body => !body.includes('example.test/private') && !body.includes('private context')));
  const automaticWords = [{ ...legacy[0], word: 'automatic-copy-fixture', history: [legacy[0].history[0]] }];
  a.module.fixtureDisk.set('local:words', automaticWords);
  const automatic = new a.module.CloudVocabulary(new a.module.VocabularyDB('synthetic-auto-' + randomBytes(8).toString('hex')), a.client);
  await automatic.activateAccount();
  const beforePreview = bodies.length;
  const automaticPreview = await automatic.previewLocalMigration();
  assert.equal((await automatic.status()).enabled, true);
  assert.equal(bodies.length, beforePreview, 'Preview preserves automatic sync without publishing local words');
  await automatic.confirmLocalMigration(automaticPreview.token);
  assert.equal((await automatic.status()).pending, 0);
  assert.equal((await runtime.DB.prepare('SELECT count FROM vocabulary_entries WHERE user_id=? AND word=?')
    .bind('synthetic-user', 'automatic-copy-fixture').first()).count, automaticWords[0].count);
  console.log('Automatic account activation downloads cloud words; reviewed local copy syncs without a second enable step.');
  const beforeLogout = await a.client.current();
  await runtime.DB.prepare('UPDATE sessions SET access_expires_at=0 WHERE device_id=?').bind(beforeLogout.credentials.deviceId).run();
  assert.equal(await a.client.disconnect(), true);
  const rejected = await fetch(origin + '/api/v1/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: beforeLogout.credentials.refreshToken }) });
  assert.equal(rejected.status, 401);
  assert.equal((await b.client.request('/api/v1/me')).deviceId, (await b.client.current()).credentials.deviceId);
  console.log('Lost refresh response + restart, GitHub migration preview and expired-access logout passed over real HTTP.');
  console.log('Extension repository and authenticated client -> real Node/SQLite HTTP: refresh, exact restart retry, cross-device history, privacy, conflict archive and epoch fencing passed. Magpie protocol uses a synthetic provider.');
  console.log('Large copy/import histories: UTF-8 byte/count limits, full SQLite history, later resets and uninterrupted sync passed.');
  console.log('Actual anonymous extension lookup services -> public HTTP routes: server dictionary, Magpie and server-side MyMemory fallback passed with synthetic providers; no client provider requests.');
} finally {
  globalThis.fetch = originalFetch; Date.now = originalNow;
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  runtime?.DB.close(); await rm(directory, { recursive: true, force: true });
}
