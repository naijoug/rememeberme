// Inputs must be approved packageEdition output plus pinned WordNet/IPA sources.
import { readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { DictionaryAssets } from '../.build/library.mjs';
const directory = process.argv[2];
if (!directory) throw new Error('Usage: node scripts/seal-dictionary-bundle.mjs NEW_BUNDLE_DIRECTORY');
const root = resolve(directory), files = {};
for (const kind of ['ipa', 'rememberme', 'wordnet']) {
  for (const name of (await readdir(join(root, kind))).sort()) {
    if (!/^[a-zA-Z0-9_.-]+$/.test(name)) throw new Error('Invalid asset filename');
    const data = await readFile(join(root, kind, name));
    files[`${kind}/${name}`] = { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  }
}
const version = createHash('sha256').update(JSON.stringify(files)).digest('hex');
const path = join(root, 'bundle.json');
await writeFile(path, JSON.stringify({ schemaVersion: 1, version, files }, null, 2) + '\n', { flag: 'wx' });
try { new DictionaryAssets(root); }
catch (error) { await rm(path); throw error; }
console.log(JSON.stringify({ version, files: Object.keys(files).length }));
