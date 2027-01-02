/** Bundles src/widget into one self-contained HTML string for the MCP server. Runs before tests, checks and wrangler. */
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const { outputFiles } = await build({
  entryPoints: [path('src/widget/main.ts')], outdir: 'out', bundle: true, write: false, minify: true,
  format: 'esm', target: 'es2022', logLevel: 'warning',
});
const output = (extension) => outputFiles.find((f) => f.path.endsWith(extension)).text;
const css = output('.css').replace(/<\/style/gi, '<\\/style');
const js = output('.js').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Oregon SMB Directory</title><style>${css}</style></head><body><main id="root"><p>Loading…</p></main><script type="module">${js}</script></body></html>`;
await mkdir(path('src/generated'), { recursive: true });
await writeFile(path('src/generated/cards.ts'), `const html: string = ${JSON.stringify(html)};\nexport default html;\n`);
console.log(`Assistant cards: ${Math.round(html.length / 1024)} KB`);
