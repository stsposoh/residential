/**
 * @file: main.ts
 * @description: Page boot: global styles, loader, nav theme, shared WebGL renderer and section map, hero intro, Lenis smooth scroll driven by the GSAP ticker and synced to ScrollTrigger
 * @dependencies: gsap, gsap/ScrollTrigger, lenis, ./styles/*, ./gl/*, ./scroll/timeline, ./ui/*
 * @created: 2026-12-13
 */
import 'lenis/dist/lenis.css';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/page.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createHeroPen } from './gl/hero-pen';
import { createRenderer } from './gl/renderer';
import { initTimeline } from './scroll/timeline';
import { runLoader } from './ui/loader';
import { initNav } from './ui/nav';
import { initHeroIntro } from './ui/pen';

gsap.registerPlugin(ScrollTrigger);

const INTRO_TIMEOUT_MS = 10000;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loaded = runLoader();
initNav();
const renderer = createRenderer();

const intro = initHeroIntro({ animate: !reducedMotion && Boolean(renderer) });
const pen = renderer && !reducedMotion ? createHeroPen(renderer).catch(() => null) : Promise.resolve(null);
initTimeline({ ink: renderer && !reducedMotion ? pen.then((handle) => handle?.ink ?? null) : null });
// a stalled pen download must not leave the hero blank: the intro falls back to its end state
const penOrTimeout = Promise.race([pen, new Promise<null>((resolve) => setTimeout(() => resolve(null), INTRO_TIMEOUT_MS))]);
Promise.all([loaded, penOrTimeout]).then(([, handle]) => intro.play(handle));

if (!reducedMotion) {
  const lenis = new Lenis({ autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
