/**
 * @file: vite-rig-plugin.ts
 * @description: Dev-server endpoints for the camera rig page: persist poses to camera-rig.json and write PNG shots to assets-src/refs
 * @dependencies: vite, node:fs
 * @created: 2026-12-12
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const RIG_FILE = 'src/data/camera-rig.json';
const REFS_DIR = 'assets-src/refs';
const SAFE_NAME = /^[\w.-]+$/;

const readBody = async (request: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
};

const savePose = async (root: string, body: { name: string; pose: unknown }) => {
  const file = resolve(root, RIG_FILE);
  const rig = JSON.parse(await readFile(file, 'utf8'));
  rig.poses[body.name] = body.pose;
  const json = JSON.stringify(rig, null, 2).replace(/\[\s+([^\]{}]+?)\s+\]/g, (_, items: string) => `[${items.split(/,\s+/).join(', ')}]`);
  await writeFile(file, `${json}\n`);
};

const saveShot = async (root: string, body: { name: string; dataUrl: string }) => {
  const dir = resolve(root, REFS_DIR);
  await mkdir(dir, { recursive: true });
  const base64 = body.dataUrl.replace(/^data:image\/png;base64,/, '');
  await writeFile(resolve(dir, `${body.name}.png`), Buffer.from(base64, 'base64'));
};

export const rigPlugin = (): Plugin => ({
  name: 'rig-endpoints',
  apply: 'serve',
  configureServer(server) {
    const { root } = server.config;
    const routes: Record<string, (body: never) => Promise<void>> = {
      '/__rig/pose': (body) => savePose(root, body),
      '/__rig/shot': (body) => saveShot(root, body),
    };

    server.middlewares.use(async (request, response, next) => {
      const handler = request.method === 'POST' && request.url ? routes[request.url] : undefined;
      if (!handler) return next();
      try {
        const body = JSON.parse(await readBody(request));
        if (!SAFE_NAME.test(body.name)) throw new Error(`Invalid name: ${body.name}`);
        await handler(body as never);
        response.statusCode = 204;
        response.end();
      } catch (error) {
        response.statusCode = 400;
        response.end(String(error));
      }
    });
  },
});
