/**
 * @file: renderer.ts
 * @description: The page's single WebGLRenderer on a fixed canvas behind the DOM; renders only the active pass and idles otherwise
 * @dependencies: three, gsap
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { SRGBColorSpace, WebGLRenderer } from 'three';

export interface Pass {
  /** front: the canvas rises above the page content (pointer-events stay off), e.g. the hero pen over the paper */
  layer?: 'front' | 'back';
  render(renderer: WebGLRenderer, time: number, delta: number): void;
  resize?(width: number, height: number): void;
  /** called when the pass becomes the active one or stops being it */
  activate?(active: boolean): void;
}

const passes = new Map<string, Pass>();
let renderer: WebGLRenderer | null = null;
let activeName: string | null = null;

const maxPixelRatio = () => (window.matchMedia('(max-width: 767px)').matches ? 1.5 : 2);

const resize = () => {
  if (!renderer) return;
  // the canvas box excludes the scrollbar, window.innerWidth does not
  const { clientWidth: width, clientHeight: height } = renderer.domElement;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio()));
  renderer.setSize(width, height, false);
  passes.forEach((pass) => pass.resize?.(width, height));
};

const tick = (time: number, deltaMs: number) => {
  const pass = activeName ? passes.get(activeName) : undefined;
  if (!renderer || !pass) return;
  pass.render(renderer, time, deltaMs / 1000);
};

const syncVisibility = () => {
  if (!renderer) return;
  const pass = activeName ? passes.get(activeName) : undefined;
  renderer.domElement.toggleAttribute('data-active', Boolean(pass));
  renderer.domElement.dataset.layer = pass?.layer ?? 'back';
};

export const createRenderer = (): WebGLRenderer | null => {
  const canvas = document.createElement('canvas');
  canvas.className = 'gl-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    document.documentElement.classList.add('no-webgl');
    return null;
  }

  renderer.outputColorSpace = SRGBColorSpace;
  document.body.prepend(canvas);
  resize();
  window.addEventListener('resize', resize);
  gsap.ticker.add(tick);
  return renderer;
};

export const registerPass = (name: string, pass: Pass): void => {
  passes.set(name, pass);
  if (renderer) pass.resize?.(renderer.domElement.clientWidth, renderer.domElement.clientHeight);
  syncVisibility();
};

export const setActivePass = (name: string | null): void => {
  // passes may idle on their last frame, so a switch starts from a clean canvas
  if (renderer && name !== activeName) {
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
  }
  if (name !== activeName) {
    if (activeName) passes.get(activeName)?.activate?.(false);
    if (name) passes.get(name)?.activate?.(true);
  }
  activeName = name;
  syncVisibility();
};

export const getActivePass = (): string | null => activeName;

export const getRenderer = (): WebGLRenderer | null => renderer;
