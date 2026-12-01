import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
await build({
  entryPoints: { server: 'src/server.ts', library: 'src/library.ts' },
  bundle: true, platform: 'node', target: 'node22', format: 'esm',
  outdir: '.build', outExtension: { '.js': '.mjs' }, sourcemap: true,
});
await rm('.build/dictionary', { recursive: true, force: true });
await mkdir('.build/dictionary', { recursive: true });
await cp('resources/dictionaries', '.build/dictionary', { recursive: true });

const { DictionaryAssets } = await import('../.build/library.mjs');
new DictionaryAssets('.build/dictionary');
