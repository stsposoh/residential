/**
 * @file: timeline.ts
 * @description: Master section map: each section's data-gl names the WebGL pass shown while it holds the viewport centre; the hero pins while ink floods it
 * @dependencies: gsap/ScrollTrigger, ../gl/renderer, ../ui/reveal, ../gl/fx/ink (InkState), ../ui/nav, ../ui/annotations, ../ui/film, index.html (main > section[data-gl], .hero)
 * @created: 2026-12-13
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Camera, Mesh } from 'three';
import type { InkState } from '../gl/fx/ink';
import { setActivePass } from '../gl/renderer';
import { createAnnotations } from '../ui/annotations';
import { createFilm } from '../ui/film';
import { refreshNavTheme } from '../ui/nav';
import { createHeadingReveal } from '../ui/reveal';

interface InkHandle {
  setState(next: Partial<InkState>): void;
}

interface ComplexHandle {
  camera: Camera;
  buildings: Mesh[];
  setReveal(next: number, dim?: number): void;
  setOrbit(progress: number): void;
  setMaterialise(progress: number): void;
  setFlight(progress: number): void;
}

type Film = ReturnType<typeof createFilm>;

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

// reduced motion keeps the manifesto over a dimmed maquette in place
const STATIC_DIM = 0.6;

// the maquette rises into frame from below first, then the manifesto steps aside for it
const initManifesto = (section: HTMLElement, complex: Promise<ComplexHandle | null>, animate: boolean) => {
  let handle: ComplexHandle | null = null;
  let progress = animate ? 0 : 1;
  const apply = () => {
    if (animate) handle?.setReveal(smoothstep(0.2, 0.95, progress));
    else handle?.setReveal(1, STATIC_DIM);
    if (animate) section.style.setProperty('--manifesto-opacity', String(1 - smoothstep(0.28, 0.5, progress)));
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
    // gone before the flight takes over, so it never scrolls away over the moving scene
    section.style.setProperty('--materials-opacity', String(smoothstep(0.62, 0.78, progress) * (1 - smoothstep(0.94, 1, progress))));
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

// each stop shows while the camera passes its pose (after the street tour: COURT-1 at 0.6625, 2 at 0.775, 3 at 0.8875, LOBBY at 1): [fade in from, to, fade out from, to]
const STOP_WINDOWS = [
  [0.6, 0.63, 0.69, 0.72],
  [0.71, 0.74, 0.8, 0.83],
  [0.82, 0.85, 0.91, 0.94],
  [0.93, 0.955, 0.98, 1],
];

// the camera tours the streets, then flies COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY, the last 3D frame before the film
const initCourtyard = (section: HTMLElement, complex: Promise<ComplexHandle | null>, film: Film) => {
  const stops = [...section.querySelectorAll<HTMLElement>('.stop')];
  const heading = section.querySelector<HTMLElement>('.heading');
  let revealHeading = (): void => undefined;
  if (heading) {
    // the heading plays as the intro fades in, not when the sticky stage enters
    heading.dataset.reveal = 'manual';
    document.fonts.ready.then(() => {
      revealHeading = createHeadingReveal(heading);
      apply();
    });
  }
  let progress = 0;
  let handle: ComplexHandle | null = null;
  const apply = () => {
    handle?.setFlight(progress);
    if (progress >= 0.1) revealHeading();
    // waits for the materials line to scroll clear of the bottom of the frame
    section.style.setProperty('--courtyard-intro', String(smoothstep(0.1, 0.14, progress) * (1 - smoothstep(0.24, 0.28, progress))));
    stops.forEach((stop, index) => {
      const [inFrom, inTo, outFrom, outTo] = STOP_WINDOWS[index] ?? [2, 2, 2, 2];
      stop.style.setProperty('--stop-opacity', String(smoothstep(inFrom, inTo, progress) * (1 - smoothstep(outFrom, outTo, progress))));
    });
    if (progress > 0.5) film.prepare();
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

const FILM_FADE_MS = 450;

// the film crossfades in over CAM-LOBBY-ENTRY as soon as the flight ends, then scrubs with scroll
const initArrival = (section: HTMLElement, film: Film) => {
  let shown = false;
  let timer = 0;
  const show = (next: boolean) => {
    shown = next;
    film.setShown(next);
    window.clearTimeout(timer);
    // the 3D frame only has to last as long as the crossfade
    if (next) timer = window.setTimeout(() => shown && setActivePass(null), FILM_FADE_MS);
  };
  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom bottom',
    onUpdate: (self) => film.setProgress(self.progress),
  });
  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onEnter: () => show(true),
    onEnterBack: () => show(true),
    onLeave: () => show(false),
    onLeaveBack: () => {
      setActivePass(section.previousElementSibling instanceof HTMLElement ? (section.previousElementSibling.dataset.gl ?? null) : null);
      show(false);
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
  const arrival = document.querySelector<HTMLElement>('.arrival');
  const film = arrival && animate ? createFilm(arrival) : null;
  const courtyard = document.querySelector<HTMLElement>('.courtyard');
  if (courtyard && complex && animate && film) initCourtyard(courtyard, complex, film);
  if (arrival && film) initArrival(arrival, film);

  document.querySelectorAll<HTMLElement>('main > section').forEach((section) => {
    if ((section === hero && ink) || (section === arrival && film)) return;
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
