/**
 * @file: main.ts
 * @description: Page boot: global styles, loader, nav theme, shared WebGL renderer and section map, Lenis smooth scroll driven by the GSAP ticker and synced to ScrollTrigger
 * @dependencies: gsap, gsap/ScrollTrigger, lenis, ./styles/*, ./gl/renderer, ./scroll/timeline, ./ui/*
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
import { createRenderer } from './gl/renderer';
import { initTimeline } from './scroll/timeline';
import { runLoader } from './ui/loader';
import { initNav } from './ui/nav';

gsap.registerPlugin(ScrollTrigger);
runLoader();
initNav();
createRenderer();
initTimeline();

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reducedMotion) {
  const lenis = new Lenis({ autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
