import { it, expect, vi } from 'vitest';
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DictionaryAssets } from '../src/dictionary-assets';
import { reviewedDefinition } from '../../contracts/reviewed-entry';
import { ENTRY_PATH, CATALOG_PATH, validCatalog, validEntryReply, CATEGORY_KEYS } from '../../contracts/dictionary-lookup';
import { app } from '../src/index';
import { env } from './node-bindings';
import { WindowLimiter } from '../src/node-runtime';

const directory = 'resources/dictionaries';
const assets = new DictionaryAssets(directory);
it('preserves all 146548 exact IPA spellings through the server reader', async () => {
  const signal = new AbortController().signal;
  let count = 0;
  for (let i = 0; i < 64; i++) {
    const data = JSON.parse(readFileSync(join(directory, `ipa/${i.toString(16).padStart(2, '0')}.json`), 'utf8'));
    for (const [word, value] of Object.entries(data) as [string, [string | null, string | null]][]) {
      expect(await assets.phonetics(word, signal)).toEqual({ ...(value[0] ? { us: value[0] } : {}), ...(value[1] ? { uk: value[1] } : {}) }); count++;
    }
  }
  expect(count).toBe(146548);
}, 120_000);
it('serves the approved bilingual entry, exact IPA and all category memberships without a provider', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('No provider permitted'));
  try {
    const value = await assets.entry('trick');
    expect(validEntryReply(value)).toBe(true);
    expect(value.definition).toMatchObject({ status: 'found', data: { source: 'rememberme-dict' } });
    expect(value.translation).toMatchObject({ status: 'found', data: { dictionary: { id: 'rememberme-dict' } } });
    expect(value.phonetics).toEqual({ status: 'found', data: { us: '/ˈtɹɪk/', uk: '/tɹˈɪk/' } });
    expect(validCatalog(assets.catalog)).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    const unknown = await assets.entry('remembermefixtureword');
    expect(unknown.definition.status).toBe('not_found'); expect(unknown.phonetics.status).toBe('not_found');
    await expect(assets.entry('trick', AbortSignal.abort())).rejects.toThrow();
  } finally { fetcher.mockRestore(); }
});
it('preserves every approved entry and category against the original published representation', async () => {
  const manifest = JSON.parse(readFileSync(join(directory, 'rememberme/manifest.json'), 'utf8'));
  let count = 0;
  for (const key of Object.keys(manifest.shards)) {
    const shard = JSON.parse(readFileSync(join(directory, `rememberme/${key}.json`), 'utf8'));
    for (const [word, entry] of Object.entries(shard)) {
      const value = await assets.entry(word);
      expect(value.definition).toEqual({ status: 'found', data: reviewedDefinition(entry, word, manifest.version) });
      expect(value.translation).toEqual({ status: 'found', data: reviewedDefinition(entry, word, manifest.version).translation });
      count++;
    }
  }
  expect(count).toBe(15434);
  for (const c of manifest.categories) {
    const bit = 1 << CATEGORY_KEYS.indexOf(c.category);
    expect(Object.entries(assets.catalog.membership).filter(([, mask]) => mask & bit).map(([w]) => w).sort()).toEqual(c.words.sort());
  }
}, 120_000);
it('refuses a missing or modified release before serving traffic', () => {
  const temporary = mkdtempSync(join(tmpdir(), 'rememberme-bundle-'));
  try {
    cpSync(directory, temporary, { recursive: true });
    writeFileSync(join(temporary, 'ipa/00.json'), '{}');
    expect(() => new DictionaryAssets(temporary)).toThrow('checksum');
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});
it('publishes bounded public endpoints without authentication and rejects invalid inputs', async () => {
  env.DICTIONARY_ASSETS = assets; env.LOOKUP_LIMIT = new WindowLimiter(30);
  const catalog = await app.request('https://api.example.test' + CATALOG_PATH, {}, env);
  expect(catalog.status).toBe(200); expect(validCatalog(await catalog.json())).toBe(true);
  const post = (input: unknown) => app.request('https://api.example.test' + ENTRY_PATH,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }, env);
  expect((await post({ word: ' Trick ', target: 'zh-CN' })).status).toBe(200);
  for (const input of [{ word: 'trick' }, { word: 'trick', target: 'en' }, { word: '<img>', target: 'zh-CN' },
    { word: 'trick', target: 'zh-CN', url: 'https://example.com' }]) expect((await post(input)).status).toBe(400);
});
