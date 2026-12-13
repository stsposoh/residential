/**
 * @file: run.mjs
 * @description: Dev-only: opens the Vite dev server in headless Chromium, renders the CAM-HERO buffers and writes them as PNGs
 * @dependencies: playwright (pass its package path), a running `npm run dev`; usage: node run.mjs <playwright-path> <dev-url> <out-dir> [width] [height]
 * @created: 2026-12-13
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [playwrightPath, devUrl, outDir, width = '2560', height = '1440'] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(playwrightPath);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.goto(new URL('rig.html', devUrl).href, { waitUntil: 'networkidle' });
const result = await page.evaluate(
  async ([w, h]) => (await import('/scripts/hero-sketch/render-buffers.ts')).renderBuffers(w, h),
  [Number(width), Number(height)],
);
await browser.close();

await mkdir(outDir, { recursive: true });
for (const name of ['normal', 'depth', 'id']) {
  await writeFile(resolve(outDir, `${name}.png`), Buffer.from(result[name].split(',')[1], 'base64'));
}
await writeFile(resolve(outDir, 'meta.json'), JSON.stringify({ width: Number(width), height: Number(height), depthRange: result.depthRange, meshes: result.meshes }, null, 2));
console.log(`buffers → ${outDir} (${result.meshes.length} meshes)`);
