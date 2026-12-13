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
import { createComplexScene } from './gl/scene-complex';
import { initTimeline } from './scroll/timeline';
import { initAmenities } from './ui/amenities';
import { initForm } from './ui/form';
import { runLoader } from './ui/loader';
import { initLocation } from './ui/location';
import { initNav } from './ui/nav';
import { initHeroIntro } from './ui/pen';
import { initResidences } from './ui/residences';
import { initReveals } from './ui/reveal';
import { initTriptych } from './ui/triptych';
import { initWays } from './ui/ways';

gsap.registerPlugin(ScrollTrigger);

const INTRO_TIMEOUT_MS = 10000;
const MODEL_IDLE_MS = 6000;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loaded = runLoader();
initNav();
const renderer = createRenderer();

const intro = initHeroIntro({ animate: !reducedMotion && Boolean(renderer) });
const pen = renderer && !reducedMotion ? createHeroPen(renderer).catch(() => null) : Promise.resolve(null);
// the city model stays off the critical path: it loads on the first scroll or once the intro has had its time
const complex = renderer
  ? new Promise<Awaited<ReturnType<typeof createComplexScene>> | null>((resolve) => {
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        window.removeEventListener('scroll', start);
        resolve(createComplexScene().catch(() => null));
      };
      window.addEventListener('scroll', start, { passive: true });
      loaded.then(() => setTimeout(start, MODEL_IDLE_MS));
    })
  : null;
initTimeline({ ink: renderer && !reducedMotion ? pen.then((handle) => handle?.ink ?? null) : null, complex, animate: !reducedMotion });
initReveals({ animate: !reducedMotion });
initTriptych({ animate: !reducedMotion });
initWays({ animate: !reducedMotion, gl: Boolean(renderer) });
initResidences({ complex, animate: !reducedMotion });
initAmenities({ complex, animate: !reducedMotion });
initLocation({ animate: !reducedMotion });
initForm({ animate: !reducedMotion });
// a stalled pen download must not leave the hero blank: the intro falls back to its end state
const penOrTimeout = Promise.race([pen, new Promise<null>((resolve) => setTimeout(() => resolve(null), INTRO_TIMEOUT_MS))]);
const played = Promise.all([loaded, penOrTimeout]).then(([, handle]) => intro.play(handle));

if (!reducedMotion) {
  const lenis = new Lenis({ autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  // ahead of the render tick, so each frame draws the scroll position its triggers have just applied
  gsap.ticker.add((time) => lenis.raf(time * 1000), false, true);
  gsap.ticker.lagSmoothing(0);
  // the page holds still until the hero intro has played: stopped Lenis swallows wheel and touch, the scroll keys are held
  // here; a reload mid-page restores the position past the hero, and then nothing is held
  if (renderer) {
    const scrollKeys = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);
    const holdKeys = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const field = target?.closest('input, textarea, select, [contenteditable]');
      // Space still presses a focused button or link
      const control = event.key === ' ' && target?.closest('button, a[href]');
      if (scrollKeys.has(event.key) && !field && !control) event.preventDefault();
    };
    const release = () => {
      window.removeEventListener('keydown', holdKeys);
      window.removeEventListener('scroll', onRestore);
      lenis.start();
    };
    const onRestore = () => {
      if (window.scrollY > 0) release();
    };
    lenis.stop();
    window.addEventListener('keydown', holdKeys);
    window.addEventListener('scroll', onRestore, { passive: true });
    onRestore();
    played.then(release);
  }
}
