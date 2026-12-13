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

interface Piece {
  /** scroll length in svh */
  svh: number;
  from: number;
  to: number;
  /** out: even speed, slowing into the end; default: eases in and out */
  ease?: 'out';
}

const KNEE = 0.75;
const easeOut = (x: number) => {
  const speed = 1 / (KNEE + (1 - KNEE) / 2);
  return x < KNEE ? speed * x : speed * (KNEE + (x - KNEE) - (x - KNEE) ** 2 / (2 * (1 - KNEE)));
};

/** Maps scroll through a run of pieces (moves and holds, in svh) to a value; positions are in svh from the start. */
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
      const eased = piece.ease === 'out' ? easeOut(local) : smoothstep(0, 1, local);
      return piece.from + (piece.to - piece.from) * eased;
    },
  };
};

// courtyard scroll in svh (page.css sets the section to this plus one screen): the street tour into CAM-COURT-1,
// then a hold at each stop with a leg between them; the last hold runs to the end, under the crossfade into the film
const TOUR_SVH = 729;
const LEG_SVH = 124;
const HOLD_SVH = 120;
const LAST_HOLD_SVH = 160;
// a stop's text starts this far before the camera arrives and ends as far after it leaves
const STOP_LEAD_SVH = 40;
const INTRO_SVH = [110, 154, 264, 308];

const courtyardPieces = (stops: number[]): Piece[] =>
  stops.flatMap((at, index) => [
    index ? { svh: LEG_SVH, from: stops[index - 1], to: at } : { svh: TOUR_SVH, from: 0, to: at, ease: 'out' as const },
    { svh: index === stops.length - 1 ? LAST_HOLD_SVH : HOLD_SVH, from: at, to: at },
  ]);

// the stop plays while the camera holds: the title fades in large at the centre and dissolves, comes back at the side
// with its paragraph, then the circle opens; all of it clears as the camera moves on
const setStop = (stop: HTMLElement, local: number) => {
  const out = smoothstep(0.82, 0.96, local);
  stop.style.setProperty('--stop-display', String(smoothstep(0.04, 0.2, local) * (1 - smoothstep(0.26, 0.34, local))));
  stop.style.setProperty('--stop-side', String(smoothstep(0.34, 0.48, local) * (1 - out)));
  stop.style.setProperty('--stop-circle', String(smoothstep(0.46, 0.64, local) * (1 - out)));
  stop.style.visibility = local > 0 && local < 1 ? 'visible' : 'hidden';
};

// the camera tours the streets, then flies COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY, holding at each for its chapter stop
const initCourtyard = (section: HTMLElement, complex: Promise<ComplexHandle | null>, film: Film) => {
  const stops = [...section.querySelectorAll<HTMLElement>('.stop')];
  const dots = [...section.querySelectorAll<HTMLAnchorElement>('.chapter-dots a')];
  const scrub = createScrub(courtyardPieces(FLIGHT_STOPS));
  // a stop's window: from its lead-in to its lead-out, as much again after the hold
  const windows = FLIGHT_STOPS.map((_, index) => {
    const arrive = scrub.starts[index * 2 + 1];
    return [arrive - STOP_LEAD_SVH, arrive + HOLD_SVH + STOP_LEAD_SVH];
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
    section.style.setProperty('--dots', String(smoothstep(windows[0][0], windows[0][0] + STOP_LEAD_SVH, svh)));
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
// the film scrubs at this rate; it holds for a caption at the end of V1, V5, V6a, V6b2 and V7b
const FILM_SVH_PER_SECOND = 700 / TOTAL;
const CAPTION_HOLD_SVH = 80;
const CAPTION_AFTER = ['V1-lobby', 'V5-lift', 'V6a-corridor', 'V6b2-hall', 'V7b-railing'];

const filmPieces = () => {
  const pieces: Piece[] = [];
  let moving = 0;
  let time = 0;
  CLIPS.forEach((clip) => {
    moving += clip.duration;
    if (!CAPTION_AFTER.includes(clip.name)) return;
    pieces.push({ svh: moving * FILM_SVH_PER_SECOND, from: time / TOTAL, to: (time + moving) / TOTAL });
    time += moving;
    moving = 0;
    pieces.push({ svh: CAPTION_HOLD_SVH, from: time / TOTAL, to: time / TOTAL });
  });
  return pieces;
};

// the film crossfades in over CAM-LOBBY-ENTRY as soon as the flight ends, then scrubs with scroll
const initArrival = (section: HTMLElement, film: Film) => {
  const captions = [...section.querySelectorAll('figcaption')].map((caption) => caption.textContent?.trim() ?? '');
  const scrub = createScrub(filmPieces());
  const holds = scrub.starts.filter((_, index) => index % 2 === 1);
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
      const svh = self.progress * scrub.total;
      film.setProgress(scrub.value(svh));
      // the caption of the nearest hold slides in as the frame stops and out as the film moves on
      const index = holds.reduce((found, start, i) => (svh >= start - CAPTION_HOLD_SVH ? i : found), 0);
      const start = holds[index];
      const amount = smoothstep(start, start + CAPTION_HOLD_SVH * 0.4, svh) * (1 - smoothstep(start + CAPTION_HOLD_SVH * 0.95, start + CAPTION_HOLD_SVH * 1.25, svh));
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
