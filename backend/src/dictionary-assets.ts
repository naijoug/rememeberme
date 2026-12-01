import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ApiError } from '../../contracts/api-v1';
import { CATEGORY_KEYS, CATEGORY_LABELS, CATALOG_MAX_BYTES, found, missing, unavailable, record, lookupWord,
  validCatalog, validEntryReply, bundleVersion, type Catalog, type EntryReply, type Field } from '../../contracts/dictionary-lookup';
import { reviewedDefinition, validReviewedEntry } from '../../contracts/reviewed-entry';
import type { Definition, PhoneticTranscriptions } from '../../contracts/dictionary-types';
import { SharedLookup } from '../../contracts/shared-lookup';
import { ServerWordNet } from './wordnet';

const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
interface FileInfo { bytes: number; sha256: string }
interface Manifest { version: string; entries: number; words: Record<string, string>; shards: Record<string, FileInfo> }
/** Immutable release resources. Startup fails before accepting traffic if a bundle is incomplete. */
export class DictionaryAssets {
  readonly catalog: Catalog;
  private manifest: Manifest;
  private files: Record<string, FileInfo>;
  private cache = new Map<string, Record<string, unknown>>();
  private pending = new SharedLookup<Record<string, unknown>>(1500, 'Dictionary shard timed out');
  private wordnet: ServerWordNet;
  constructor(private directory: string) {
    const bundle = JSON.parse(readFileSync(join(directory, 'bundle.json'), 'utf8'));
    if (bundle.schemaVersion !== 1 || !bundleVersion(bundle.version) || !record(bundle.files)) throw new Error('Invalid dictionary bundle');
    this.files = bundle.files;
    for (const [path, info] of Object.entries(this.files)) {
      if (!/^(wordnet|rememberme|ipa)\/[a-zA-Z0-9_.-]+$/.test(path) || !Number.isSafeInteger(info.bytes)
        || info.bytes < 1 || info.bytes > 2 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(info.sha256)) throw new Error('Invalid dictionary file manifest');
      const data = readFileSync(join(directory, path));
      if (data.length !== info.bytes || sha(data) !== info.sha256) throw new Error('Dictionary bundle checksum mismatch');
    }
    if (sha(JSON.stringify(this.files)) !== bundle.version) throw new Error('Dictionary bundle version mismatch');
    const read = (path: string) => {
      if (!this.files[path]) throw new Error('Dictionary bundle file missing');
      return JSON.parse(readFileSync(join(directory, path), 'utf8'));
    };
    const manifest = read('rememberme/manifest.json');
    if (manifest.schemaVersion !== 1 || manifest.reviewMethod !== 'ai-assisted-v1' || !/^[a-f0-9]{24}$/.test(manifest.version)
      || !record(manifest.words) || !record(manifest.shards) || !Array.isArray(manifest.categories)) throw new Error('Invalid reviewed manifest');
    this.manifest = manifest;
    const counts: Record<string, number> = {};
    for (const [kind, count] of [['rememberme', 256], ['wordnet', 256], ['ipa', 64]] as const) {
      let entries = 0;
      if (readdirSync(join(directory, kind)).filter(f => /^[a-f0-9]{2}\.json$/.test(f)).length !== count) throw new Error('Invalid shard count');
      for (let i = 0; i < count; i++) {
        const key = i.toString(16).padStart(2, '0'), path = `${kind}/${key}.json`, shard = read(path);
        if (!record(shard)) throw new Error('Invalid dictionary shard');
        for (const [word, value] of Object.entries(shard)) {
          if (!lookupWord(word)) throw new Error('Invalid dictionary key');
          if (kind === 'rememberme' && (!validReviewedEntry(value, word) || manifest.words[word] !== key
            || manifest.shards[key]?.sha256 !== this.files[path].sha256 || manifest.shards[key]?.bytes !== this.files[path].bytes)) throw new Error('Invalid reviewed shard');
          if (kind === 'ipa' && (!Array.isArray(value) || value.length !== 2 || value.some(v => v !== null && (typeof v !== 'string' || !v || v.length > 2000)))) throw new Error('Invalid IPA shard');
        }
        entries += Object.keys(shard).length;
      }
      counts[kind] = entries;
    }
    const wn = read('wordnet/metadata.json'), ipa = read('ipa/metadata.json');
    if (counts.rememberme !== manifest.entries || Object.keys(manifest.words).length !== manifest.entries
      || counts.wordnet !== wn.entries || counts.ipa !== ipa.entries) throw new Error('Dictionary entry count mismatch');
    const membership: Record<string, number> = {};
    const categories = CATEGORY_KEYS.map((category, index) => {
      const c = manifest.categories.find((c: { category: string }) => c.category === category);
      if (!c || !Array.isArray(c.words) || new Set(c.words).size !== c.covered) throw new Error('Invalid dictionary category');
      for (const word of c.words) {
        if (!Object.hasOwn(manifest.words, word)) throw new Error('Unknown category word');
        membership[word] = (membership[word] ?? 0) | (1 << index);
      }
      return { category, label: CATEGORY_LABELS[category], target: c.target, covered: c.covered, excluded: c.excluded, sourceUrl: c.source.url };
    });
    this.catalog = { schemaVersion: 1, bundleVersion: bundle.version,
      versions: { rememberme: manifest.version, wordnet: wn.package, ipa: this.files['ipa/metadata.json'].sha256, categories: manifest.version },
      entries: manifest.entries, categories, membership };
    if (!validCatalog(this.catalog) || Buffer.byteLength(JSON.stringify(this.catalog)) > CATALOG_MAX_BYTES) throw new Error('Invalid dictionary catalog');
    this.wordnet = new ServerWordNet(join(directory, 'wordnet'));
  }
  private async shard(path: string, signal: AbortSignal): Promise<Record<string, unknown>> {
    signal.throwIfAborted();
    const cached = this.cache.get(path);
    if (cached) { this.cache.delete(path); this.cache.set(path, cached); return cached; }
    return this.pending.run(path, async signal => {
    const data = await readFile(join(this.directory, path), { signal });
    const info = this.files[path];
    if (!info || data.length !== info.bytes || sha(data) !== info.sha256) throw new Error('Dictionary shard unavailable');
    const value: unknown = JSON.parse(data.toString('utf8'));
    if (!record(value)) throw new Error('Invalid dictionary shard');
    signal.throwIfAborted(); this.cache.set(path, value);
    while (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value!);
    return value;
    }, signal);
  }
  async phonetics(word: string, signal: AbortSignal): Promise<PhoneticTranscriptions | null> {
    if (!lookupWord(word)) throw new ApiError('INVALID_LOOKUP_WORD');
    let hash = 2166136261; for (const c of word) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
    const shard = await this.shard(`ipa/${(hash & 63).toString(16).padStart(2, '0')}.json`, signal);
    if (!Object.hasOwn(shard, word)) return null;
    const value = shard[word] as [string | null, string | null];
    return { ...(value[0] ? { us: value[0] } : {}), ...(value[1] ? { uk: value[1] } : {}) };
  }
  async entry(word: string, signal?: AbortSignal): Promise<EntryReply> {
    if (!lookupWord(word)) throw new ApiError('INVALID_LOOKUP_WORD');
    const controller = new AbortController();
    const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    const timer = setTimeout(abort, 1500);
    const safe = async <T>(fn: () => Promise<T | null>): Promise<Field<T>> => {
      try { const value = await fn(); controller.signal.throwIfAborted(); return value === null ? missing() : found(value); }
      catch { return unavailable(); }
    };
    try {
      const reviewed = await safe(async () => {
        if (!Object.hasOwn(this.manifest.words, word)) return null;
        const shard = await this.shard(`rememberme/${this.manifest.words[word]}.json`, controller.signal);
        return reviewedDefinition(shard[word], word, this.manifest.version);
      });
      const [definition, phonetics] = await Promise.all([
        reviewed.status === 'found' ? Promise.resolve(reviewed) : safe(async () => {
          const value = await this.wordnet.getDefinition(word, controller.signal);
          // A broken reviewed shard is not a normal miss, even when WordNet has no result.
          if (!value && reviewed.status === 'unavailable') throw new Error('Reviewed dictionary unavailable');
          return value as Definition | null;
        }),
        safe<PhoneticTranscriptions>(() => this.phonetics(word, controller.signal)),
      ]);
      signal?.throwIfAborted();
      const reply: EntryReply = { schemaVersion: 1, word, bundleVersion: this.catalog.bundleVersion, definition,
        translation: reviewed.status === 'found' ? found(reviewed.data.translation!) : reviewed.status === 'not_found' ? missing() : unavailable(),
        phonetics, categories: found(CATEGORY_KEYS.filter((_, i) => ((this.catalog.membership[word] ?? 0) & (1 << i)) !== 0)) };
      if (!validEntryReply(reply)) throw new ApiError('DICTIONARY_INVALID_RESPONSE', 502);
      return reply;
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
  }
}
