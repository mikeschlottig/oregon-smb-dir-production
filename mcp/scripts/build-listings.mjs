/** Writes src/generated/listings.json from the site's published listings. Runs before tests, checks and wrangler. */
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const { outputFiles } = await build({
  entryPoints: [path('export-listings.ts')], bundle: true, write: false, format: 'esm', platform: 'node',
  alias: { '@': path('../../src') }, nodePaths: [path('../node_modules')],
  loader: { '.png': 'empty', '.jpg': 'empty', '.webp': 'empty' }, logLevel: 'warning',
});
const bundle = path('../src/generated/export-listings.mjs');
await mkdir(path('../src/generated'), { recursive: true });
await writeFile(bundle, outputFiles[0].text);
const { default: file } = await import(bundle);
const json = JSON.stringify(file);
await writeFile(path('../src/generated/listings.json'), json);
console.log(`Listings: ${file.listings.length}, ${Math.round(json.length / 1024)} KB`);
