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
import { FLIGHT_STOPS } from '../gl/scene-complex';
import { createAnnotations } from '../ui/annotations';
import { CLIPS, TOTAL, createFilm } from '../ui/film';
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
  setFinale(amount: number): void;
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
  if (!animate) {
    // the residences clear the veil when they hand the scene back, so the dim comes back with the section
    ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom top', onEnterBack: apply });
    return;
  }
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

interface Piece {
  /** scroll length in svh */
  svh: number;
  from: number;
  to: number;
}

/** Maps scroll (in svh from the start) linearly through a run of pieces to a value. */
const createScrub = (pieces: Piece[]) => {
  const starts: number[] = [];
  pieces.forEach((_, index) => starts.push(index ? starts[index - 1] + pieces[index - 1].svh : 0));
  const total = starts[starts.length - 1] + pieces[pieces.length - 1].svh;
  return {
    total,
    starts,
    value(svh: number) {
      let index = 0;
      while (index < pieces.length - 1 && svh >= starts[index + 1]) index += 1;
      const piece = pieces[index];
      const local = Math.min(Math.max((svh - starts[index]) / piece.svh, 0), 1);
      return piece.from + (piece.to - piece.from) * local;
    },
  };
};

// courtyard scroll in svh (page.css sets the section to this plus one screen): the street tour into CAM-COURT-1, then
// the legs between the stops, long enough for a stop to play while the camera keeps moving
const TOUR_SVH = 729;
const LEG_SVH = 220;
const STOP_SVH = 200;
const INTRO_SVH = [110, 154, 264, 308];

// the last leg is longer by half a stop: that stop has to clear before the flight ends, under the film's crossfade
const legSvh = (index: number, count: number) => (index === 0 ? TOUR_SVH : LEG_SVH + (index === count - 1 ? STOP_SVH / 2 : 0));

const courtyardPieces = (stops: number[]): Piece[] =>
  stops.map((at, index) => ({ svh: legSvh(index, stops.length), from: index ? stops[index - 1] : 0, to: at }));

// the stop plays as the camera passes its pose: the title fades in large at the centre and dissolves, comes back at the
// side with its paragraph, then the circle opens; all of it clears before the next one
const setStop = (stop: HTMLElement, local: number) => {
  const out = smoothstep(0.82, 0.96, local);
  stop.style.setProperty('--stop-display', String(smoothstep(0.04, 0.2, local) * (1 - smoothstep(0.26, 0.34, local))));
  stop.style.setProperty('--stop-side', String(smoothstep(0.34, 0.48, local) * (1 - out)));
  stop.style.setProperty('--stop-circle', String(smoothstep(0.46, 0.64, local) * (1 - out)));
  stop.style.visibility = local > 0 && local < 1 ? 'visible' : 'hidden';
};

// the camera tours the streets, then flies COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY without stopping; the chapter stops play on the way
const initCourtyard = (section: HTMLElement, complex: Promise<ComplexHandle | null>, film: Film) => {
  const stops = [...section.querySelectorAll<HTMLElement>('.stop')];
  const dots = [...section.querySelectorAll<HTMLAnchorElement>('.chapter-dots a')];
  const scrub = createScrub(courtyardPieces(FLIGHT_STOPS));
  // a stop's window is centred on the camera passing its pose; the last ends with the flight, before the film
  const windows = FLIGHT_STOPS.map((_, index) => {
    const arrive = scrub.starts[index] + legSvh(index, FLIGHT_STOPS.length);
    const from = Math.min(arrive - STOP_SVH / 2, scrub.total - STOP_SVH);
    return [from, from + STOP_SVH];
  });
  stops.forEach((stop) => {
    const display = document.createElement('div');
    display.className = 'stop__display';
    display.setAttribute('aria-hidden', 'true');
    display.textContent = stop.querySelector('.stop__title')?.textContent ?? '';
    stop.prepend(display);
  });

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
  let svh = 0;
  let current = -1;
  let handle: ComplexHandle | null = null;
  const apply = () => {
    const progress = scrub.value(svh);
    handle?.setFlight(progress);
    if (svh >= INTRO_SVH[0]) revealHeading();
    const [inFrom, inTo, outFrom, outTo] = INTRO_SVH;
    section.style.setProperty('--courtyard-intro', String(smoothstep(inFrom, inTo, svh) * (1 - smoothstep(outFrom, outTo, svh))));
    stops.forEach((stop, index) => {
      const [from, to] = windows[index];
      setStop(stop, (svh - from) / (to - from));
    });
    section.style.setProperty('--dots', String(smoothstep(windows[0][0], windows[0][0] + STOP_SVH * 0.2, svh)));
    const next = windows.reduce((found, [from], index) => (svh >= from ? index : found), -1);
    if (next !== current) {
      dots.forEach((dot, index) => dot.setAttribute('aria-current', String(index === next)));
      current = next;
    }
    if (progress > 0.5) film.prepare();
  };
  complex.then((next) => {
    handle = next;
    apply();
  });
  const trigger = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      svh = self.progress * scrub.total;
      apply();
    },
  });
  // a dot jumps to its stop with the paragraph and circle in place
  dots.forEach((dot, index) => {
    dot.addEventListener('click', (event) => {
      event.preventDefault();
      const [from, to] = windows[index];
      window.scrollTo({ top: trigger.start + ((from + (to - from) * 0.66) / scrub.total) * (trigger.end - trigger.start), behavior: 'instant' });
    });
  });
};

const FILM_FADE_MS = 450;
// a one-line caption slides in near the end of V1, V5, V6a, V6b2 and V7b while the film keeps moving (arrival: 700svh)
const FILM_SVH = 700;
const CAPTION_AFTER = ['V1-lobby', 'V5-lift', 'V6a-corridor', 'V6b2-hall', 'V7b-railing'];
const captionEnds = () => {
  let time = 0;
  return CLIPS.flatMap((clip) => {
    time += clip.duration;
    return CAPTION_AFTER.includes(clip.name) ? [(time / TOTAL) * FILM_SVH] : [];
  });
};

// the film crossfades in over CAM-LOBBY-ENTRY as soon as the flight ends, then scrubs with scroll
const initArrival = (section: HTMLElement, film: Film) => {
  const captions = [...section.querySelectorAll('figcaption')].map((caption) => caption.textContent?.trim() ?? '');
  const ends = captionEnds();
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
    onUpdate: (self) => {
      film.setProgress(self.progress);
      const svh = self.progress * FILM_SVH;
      const index = ends.reduce((found, end, i) => (svh >= end - 80 ? i : found), 0);
      const end = ends[index];
      const amount = smoothstep(end - 80, end - 45, svh) * (1 - smoothstep(end + 15, end + 45, svh));
      film.setCaption(captions[index] ?? '', amount);
    },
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

// reduced motion holds the finale settled on its sketch lines
const STATIC_DISSOLVE = 1;

// the white maquette behind the form breaks up into its sketch lines over the section
const initBook = (section: HTMLElement, complex: Promise<ComplexHandle | null>, animate: boolean) => {
  complex.then((handle) => {
    if (!handle) return;
    if (!animate) {
      handle.setFinale(STATIC_DISSOLVE);
      return;
    }
    ScrollTrigger.create({
      trigger: section,
      start: 'top 60%',
      end: 'bottom bottom',
      onUpdate: ({ progress }) => handle.setFinale(progress),
      onRefresh: ({ progress }) => handle.setFinale(progress),
    });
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
  const book = document.querySelector<HTMLElement>('.book');
  if (book && complex) initBook(book, complex, animate);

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
