/**
 * @file: signature.mjs
 * @description: Dev-only: renders a phrase in the script face on a canvas through the dev server and writes the raster plus its text metrics
 * @dependencies: playwright (pass its package path), a running `npm run dev`; usage: node signature.mjs <playwright-path> <dev-url> <out-dir> "<text>"
 * @created: 2026-12-13
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [playwrightPath, devUrl, outDir, text] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(playwrightPath);
const FONT_SIZE = 200;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const page = await browser.newPage();
await page.goto(devUrl, { waitUntil: 'networkidle' });
const result = await page.evaluate(
  async ([phrase, size]) => {
    const font = `${size}px "Mrs Saint Delafield"`;
    await document.fonts.load(font);
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const metrics = probe.measureText(phrase);
    const pad = size * 0.25;
    const left = metrics.actualBoundingBoxLeft + pad;
    const ascent = metrics.actualBoundingBoxAscent + pad;
    const width = Math.ceil(left + metrics.actualBoundingBoxRight + pad);
    const height = Math.ceil(ascent + metrics.actualBoundingBoxDescent + pad);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.font = font;
    context.fillStyle = '#000';
    context.fillText(phrase, left, ascent);
    return { png: canvas.toDataURL('image/png'), width, height, x: left, baseline: ascent, fontSize: size };
  },
  [text, FONT_SIZE],
);
await browser.close();

await mkdir(outDir, { recursive: true });
await writeFile(resolve(outDir, 'text.png'), Buffer.from(result.png.split(',')[1], 'base64'));
const { png, ...meta } = result;
await writeFile(resolve(outDir, 'text.json'), JSON.stringify({ text, ...meta }, null, 2));
console.log(`signature raster → ${outDir}`, meta);
