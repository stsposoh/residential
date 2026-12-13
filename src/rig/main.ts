/**
 * @file: main.ts
 * @description: Dev-only camera rig page: panel wiring, pose save/load, PNG export and the scriptable window.__rig API
 * @dependencies: ./scene, ../data/camera-rig.json
 * @created: 2026-12-12
 */
import rigData from '../data/camera-rig.json';
import { createRigScene, type MaterialMode, type Pose, type Sun } from './scene';

const readPoses = (data: { poses: object }) => data.poses as Record<string, Pose>;
const poses: Record<string, Pose> = { ...readPoses(rigData) };

const canvas = document.querySelector<HTMLCanvasElement>('#rig-canvas')!;
const panel = document.querySelector<HTMLFormElement>('#rig-panel')!;
const field = <T extends Element>(name: string) => panel.elements.namedItem(name) as unknown as T;

const clayInput = field<HTMLInputElement>('clay');
const penInput = field<HTMLInputElement>('pen');
const azimuthInput = field<HTMLInputElement>('azimuth');
const elevationInput = field<HTMLInputElement>('elevation');
const fovInput = field<HTMLInputElement>('fov');
const loadSelect = field<HTMLSelectElement>('load');
const poseNameInput = field<HTMLInputElement>('poseName');
const jsonOutput = field<HTMLTextAreaElement>('json');

const rig = createRigScene(canvas);

const postJson = async (url: string, body: unknown) => {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(await response.text());
};

const syncPanel = () => {
  const { azimuth, elevation } = rig.getSun();
  const { fov } = rig.getPose();
  azimuthInput.value = String(azimuth);
  elevationInput.value = String(elevation);
  fovInput.value = String(fov);
  field<HTMLOutputElement>('azimuthOut').value = `${azimuth}°`;
  field<HTMLOutputElement>('elevationOut').value = `${elevation}°`;
  field<HTMLOutputElement>('fovOut').value = `${fov}°`;
};

const renderPoseList = () => {
  const current = loadSelect.value;
  loadSelect.replaceChildren(new Option('—', ''), ...Object.keys(poses).map((name) => new Option(name, name)));
  loadSelect.value = current;
  jsonOutput.value = JSON.stringify(poses, null, 2);
};

const setPose = (pose: Pose | string) => {
  const resolved = typeof pose === 'string' ? poses[pose] : pose;
  if (!resolved) throw new Error(`Unknown pose: ${pose}`);
  rig.setPose(resolved);
  syncPanel();
};

const setSun = (sun: Partial<Sun>) => {
  rig.setSun(sun);
  syncPanel();
};

const setMode = (mode: MaterialMode) => {
  rig.setMode(mode);
  clayInput.checked = mode === 'clay';
};

const setPenPreview = (enabled: boolean) => {
  rig.setPenPreview(enabled);
  penInput.checked = enabled;
  syncPanel();
};

const savePose = async (name: string) => {
  poses[name] = rig.getPose();
  renderPoseList();
  if (import.meta.env.DEV) await postJson('/__rig/pose', { name, pose: poses[name] });
  return poses[name];
};

/** Saves the shot to assets-src/refs through the dev server and returns the file name. */
const exportShot = async (width: number, height: number, name: string) => {
  await postJson('/__rig/shot', { name, dataUrl: rig.renderShot(width, height) });
  return `${name}.png`;
};

const downloadShot = (width: number, height: number) => {
  const link = document.createElement('a');
  link.href = rig.renderShot(width, height);
  link.download = `${loadSelect.value || 'pose'}_${width}x${height}.png`;
  link.click();
};

panel.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement;
  if (target === clayInput) setMode(clayInput.checked ? 'clay' : 'textured');
  if (target === penInput) setPenPreview(penInput.checked);
  if (target === azimuthInput || target === elevationInput) {
    setSun({ azimuth: Number(azimuthInput.value), elevation: Number(elevationInput.value) });
  }
  if (target === fovInput) setPose({ ...rig.getPose(), fov: Number(fovInput.value) });
});

loadSelect.addEventListener('change', () => {
  if (loadSelect.value) setPose(loadSelect.value);
});

panel.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!button) return;
  if (button.dataset.action === 'save') {
    const name = poseNameInput.value.trim();
    if (name) savePose(name).catch(console.error);
  }
  if (button.dataset.action === 'shot') {
    const [width, height] = button.dataset.size!.split('x').map(Number);
    downloadShot(width, height);
  }
});

const ready = Promise.all([rig.loadCity(), rig.loadPen()]);

const api = {
  ready,
  poses,
  getPose: rig.getPose,
  setPose,
  setMode,
  setSun,
  setPenPreview,
  savePose,
  exportShot,
};

declare global {
  interface Window { __rig: typeof api }
}
window.__rig = api;

// Saving a pose rewrites camera-rig.json; accept it in place so the page keeps its state.
import.meta.hot?.accept('../data/camera-rig.json', (module) => {
  if (!module) return;
  Object.assign(poses, readPoses(module.default));
  renderPoseList();
});

const initialPose =poses['CAM-HERO'] ?? { position: [260, 160, 260], target: [0, 20, 0], fov: 38 };
setPose(initialPose);
renderPoseList();
syncPanel();
rig.start();
