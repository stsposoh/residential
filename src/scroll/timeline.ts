/**
 * @file: timeline.ts
 * @description: Master section map: each section's data-gl names the WebGL pass shown while it holds the viewport centre; the hero pins while ink floods it
 * @dependencies: gsap/ScrollTrigger, ../gl/renderer, ../gl/fx/ink (InkState), ../ui/nav, index.html (main > section[data-gl], .hero)
 * @created: 2026-12-13
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { InkState } from '../gl/fx/ink';
import { setActivePass } from '../gl/renderer';
import { refreshNavTheme } from '../ui/nav';

interface InkHandle {
  setState(next: Partial<InkState>): void;
}

interface ComplexHandle {
  setReveal(next: number): void;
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
