/**
 * @file: timeline.ts
 * @description: Master section map: each section's data-gl names the WebGL pass shown while it holds the viewport centre; the hero pins while ink floods it
 * @dependencies: gsap/ScrollTrigger, ../gl/renderer, ../gl/fx/ink (InkState), ../ui/nav, index.html (main > section[data-gl], .hero)
 * @created: 2026-12-13
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Camera, Mesh } from 'three';
import type { InkState } from '../gl/fx/ink';
import { setActivePass } from '../gl/renderer';
import { createAnnotations } from '../ui/annotations';
import { refreshNavTheme } from '../ui/nav';

interface InkHandle {
  setState(next: Partial<InkState>): void;
}

interface ComplexHandle {
  camera: Camera;
  buildings: Mesh[];
  setReveal(next: number): void;
  setOrbit(progress: number): void;
  setMaterialise(progress: number): void;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

// reduced motion keeps the manifesto over a dimmed maquette
const STATIC_REVEAL = 0.4;

// the maquette rises from black first, then the manifesto steps aside for it
const initManifesto = (section: HTMLElement, complex: Promise<ComplexHandle | null>, animate: boolean) => {
  let handle: ComplexHandle | null = null;
  let progress = animate ? 0 : 1;
  const apply = () => {
    handle?.setReveal(animate ? smoothstep(0.2, 0.85, progress) : STATIC_REVEAL);
    if (animate) section.style.setProperty('--manifesto-opacity', String(1 - smoothstep(0.3, 0.6, progress)));
  };
  complex.then((next) => {
    handle = next;
    apply();
  });
  if (!animate) return;
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      progress = self.progress;
      apply();
    },
  });
};


const initFlood = (hero: HTMLElement, ink: Promise<InkHandle | null>) => {
  let handle: InkHandle | null = null;
  let progress = 0;
  const apply = () => {
    handle?.setState({ target: hero, progress: progress < 1 ? progress : 0 });
    // the DOM takes over once covered; without the GL pass this is a plain cut at the end
    const inked = progress >= 1;
    // the front reaches the nav band well before the box is covered
    const underNav = progress >= 0.78;
    if (inked !== hero.classList.contains('is-inked') || underNav !== hero.classList.contains('is-nav-ink')) {
      hero.classList.toggle('is-inked', inked);
      hero.classList.toggle('is-nav-ink', underNav);
      refreshNavTheme();
    }
  };
  ink.then((next) => {
    handle = next;
    apply();
  });

  // a trigger starting at scroll 0 is not active at scroll 0, so the hero pass is switched on here
  setActivePass(hero.dataset.gl ?? null);
  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: '+=100%',
    pin: true,
    onUpdate: (self) => {
      progress = self.progress;
      apply();
    },
    onToggle: ({ isActive }) => {
      if (isActive) setActivePass(hero.dataset.gl ?? null);
    },
  });
};

// the camera orbits A → B → C while the architect's notes draw on and off
const initMaquette = (section: HTMLElement, complex: Promise<ComplexHandle | null>) => {
  const stage = section.querySelector<HTMLElement>('.maquette__stage');
  if (!stage) return;
  let progress = 0;
  let apply = (): void => undefined;
  complex.then((handle) => {
    if (!handle) return;
    const notes = createAnnotations(stage, handle.camera, handle.buildings);
    apply = () => {
      handle.setOrbit(progress);
      notes.update(progress);
    };
    apply();
  });
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      progress = self.progress;
      apply();
    },
  });
  window.addEventListener('resize', () => apply());
};

// the wave materialises the model on the way to CAM-MATERIAL; the line comes in once the place is lit
const initMaterials = (section: HTMLElement, complex: Promise<ComplexHandle | null>) => {
  let progress = 0;
  let handle: ComplexHandle | null = null;
  const apply = () => {
    section.style.setProperty('--materials-opacity', String(smoothstep(0.7, 0.9, progress)));
    handle?.setMaterialise(progress);
  };
  complex.then((next) => {
    handle = next;
    apply();
  });
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      progress = self.progress;
      apply();
    },
  });
};

export const initTimeline = ({
  ink,
  complex,
  animate,
}: {
  ink: Promise<InkHandle | null> | null;
  complex: Promise<ComplexHandle | null> | null;
  animate: boolean;
}): void => {
  const hero = document.querySelector<HTMLElement>('.hero');
  if (hero && ink) initFlood(hero, ink);
  const manifesto = document.querySelector<HTMLElement>('.manifesto');
  if (manifesto && complex) initManifesto(manifesto, complex, animate);
  const maquette = document.querySelector<HTMLElement>('.maquette');
  if (maquette && complex && animate) initMaquette(maquette, complex);
  const materials = document.querySelector<HTMLElement>('.materials');
  if (materials && complex && animate) initMaterials(materials, complex);

  document.querySelectorAll<HTMLElement>('main > section').forEach((section) => {
    if (section === hero && ink) return;
    ScrollTrigger.create({
      trigger: section,
      start: 'top center',
      end: 'bottom center',
      onToggle: ({ isActive }) => {
        if (isActive) setActivePass(section.dataset.gl ?? null);
      },
    });
  });
};
