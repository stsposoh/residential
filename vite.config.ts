/** @file: vite.config.ts @description: Vite config; relative base so the build works under any GitHub Pages repo path @dependencies: vite, scripts/vite-rig-plugin @created: 2026-12-12 */
import { defineConfig } from 'vite';
import { rigPlugin } from './scripts/vite-rig-plugin.ts';

export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [rigPlugin()],
});
