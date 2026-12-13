/**
 * @file: pen.ts
 * @description: Hero intro: the pen traces the sketch of the complex (aligned to P1), signs the name, lets an ink drop fall, and its ripple develops the photo; reduced motion and no-WebGL get the end state
 * @dependencies: gsap, ../data/hero-sketch*.json, ../data/signature-hero.json, ../gl/hero-pen (PenState), index.html (.hero__media, .hero__title)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import landscape from '../data/hero-sketch.json';
import portrait from '../data/hero-sketch-portrait.json';
import signature from '../data/signature-hero.json';
import type { RippleState } from '../gl/fx/ripple';
import type { PenState } from '../gl/hero-pen';

type SketchData = typeof landscape;
interface PenHandle {
  setState(next: Partial<PenState>): void;
  ripple: {
    setState(next: Partial<RippleState>): void;
    setSources(photo: HTMLImageElement, mask: HTMLImageElement, lines: HTMLCanvasElement): void;
  };
}
interface Leg {
  svg: SVGSVGElement;
  path: SVGPathElement;
  total: number;
  duration: number;
}
interface Slot {
  leg: Leg;
  travelStart: number;
  drawStart: number;
  end: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
// must match the <source media> of the hero picture
const PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 767px)';
const SKETCH_SECONDS = 2;
const SIGNATURE_SECONDS = 1.2;
const STROKE_PX = 1.25;
const TRAVEL_PX_PER_SECOND = 9000;
// strokes that start where the last one ended continue without a lift
const CONTIGUOUS_PX = 10;
const INNER_PX_PER_SECOND = 1400;
// where the drop lands, as a fraction of the photo box: the courtyard
const IMPACT_LANDSCAPE = { x: 0.6, y: 0.52 };
const IMPACT_PORTRAIT = { x: 0.45, y: 0.4 };
// screen offsets at the start of the fall: the drop leans towards the viewer, its shadow away from the light
const DROP_OFFSET = { x: -10, y: -56 };
const SHADOW_OFFSET = { x: 44, y: 64 };

export const svgElement = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>) => {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};

export const addStroke = (parent: SVGElement, d: string) => {
  const path = svgElement('path', { d, pathLength: 1, 'stroke-dasharray': '1 1' });
  parent.append(path);
  return path;
};

export const setDrawn = (path: SVGPathElement, amount: number) => {
  path.style.strokeDashoffset = String(1 - amount);
};

const buildSketch = (media: HTMLElement, data: SketchData) => {
  const svg = svgElement('svg', {
    class: 'hero__sketch',
    viewBox: `0 0 ${data.width} ${data.height}`,
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  });
  const group = svgElement('g', { fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  svg.append(group);
  media.append(svg);
  const strokes = data.strokes.map((stroke) => ({ path: addStroke(group, stroke.d), outline: stroke.outline }));
  // stroke width in user units so the line stays ~1.25 CSS px at any crop of the slice
  const syncWidth = () => {
    const scale = Math.max(svg.clientWidth / data.width, svg.clientHeight / data.height);
    if (scale > 0) group.setAttribute('stroke-width', String(STROKE_PX / scale));
  };
  syncWidth();
  window.addEventListener('resize', syncWidth);
  return { svg, strokes, scale: () => Math.max(svg.clientWidth / data.width, svg.clientHeight / data.height) };
};

const buildSignature = (title: HTMLElement) => {
  const svg = svgElement('svg', {
    class: 'hero__signature',
    viewBox: `0 0 ${signature.width} ${signature.height}`,
    'aria-hidden': 'true',
  });
  svg.style.setProperty('--sig-width', String(signature.width / signature.fontSize));
  svg.style.setProperty('--sig-x', String(signature.x / signature.fontSize));
  svg.style.setProperty('--sig-baseline', String(signature.baseline / signature.fontSize));
  const mask = svgElement('mask', { id: 'signature-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: signature.width, height: signature.height });
  const brush = svgElement('g', { fill: 'none', stroke: '#fff', 'stroke-width': signature.brush, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  mask.append(brush);
  const defs = svgElement('defs', {});
  defs.append(mask);
  const text = svgElement('text', { x: signature.x, y: signature.baseline, 'font-size': signature.fontSize, mask: 'url(#signature-mask)' });
  text.textContent = signature.text;
  svg.append(defs, text);
  title.append(svg);
  title.classList.add('is-signed');
  return { svg, strokes: signature.strokes.map((stroke) => addStroke(brush, stroke.d)) };
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** Draws the finished sketch into a canvas the size of its box, for the ripple shader. */
const rasterize = async (svg: SVGSVGElement) => {
  const ratio = Math.min(window.devicePixelRatio, 2);
  const width = Math.round(svg.clientWidth * ratio);
  const height = Math.round(svg.clientHeight * ratio);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.removeAttribute('style');
  const group = clone.querySelector('g')!;
  group.setAttribute('stroke', '#1a1411');
  group.setAttribute('stroke-width', String(Number(group.getAttribute('stroke-width')) * ratio));
  clone.querySelectorAll('path').forEach((path) => {
    path.removeAttribute('style');
    path.removeAttribute('stroke-dasharray');
  });
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
  const image = await loadImage(url);
  URL.revokeObjectURL(url);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);
  return canvas;
};

const toClient = (leg: Leg, fraction: number) => {
  const point = leg.path.getPointAtLength(Math.min(Math.max(fraction, 0), 1) * leg.total);
  const matrix = leg.svg.getScreenCTM();
  return matrix ? new DOMPoint(point.x, point.y).matrixTransform(matrix) : new DOMPoint();
};

const schedule = (legs: Leg[]) => {
  const slots: Slot[] = [];
  let time = 0;
  let previous: DOMPoint | null = null;
  for (const leg of legs) {
    const start = toClient(leg, 0);
    const gap = previous ? Math.hypot(start.x - previous.x, start.y - previous.y) : Infinity;
    const travel = !previous ? 0.35 : gap < CONTIGUOUS_PX ? 0 : gsap.utils.clamp(0.03, 0.07, gap / TRAVEL_PX_PER_SECOND);
    slots.push({ leg, travelStart: time, drawStart: time + travel, end: time + travel + leg.duration });
    time += travel + leg.duration;
    previous = toClient(leg, 1);
  }
  return slots;
};

export const initHeroIntro = ({ animate }: { animate: boolean }) => {
  const hero = document.querySelector<HTMLElement>('.hero');
  const media = hero?.querySelector<HTMLElement>('.hero__media');
  const title = hero?.querySelector<HTMLElement>('.hero__title');
  if (!hero || !media || !title) return { play: () => Promise.resolve() };

  const orientation = window.matchMedia(PORTRAIT_QUERY);
  const data = orientation.matches ? portrait : landscape;
  let sketch = buildSketch(media, data);
  const sign = buildSignature(title);
  const photo = media.querySelector('img');
  const copy = hero.querySelectorAll('.hero__offer, .hero__facts');

  const showEndState = () => {
    sketch.strokes.forEach(({ path }) => setDrawn(path, 1));
    sign.strokes.forEach((path) => setDrawn(path, 1));
    hero.classList.remove('is-intro', 'is-lit');
    hero.classList.add('is-developed');
  };

  // <picture> swaps the photo on rotation; the finished sketch follows it
  orientation.addEventListener('change', () => {
    if (hero.classList.contains('is-intro')) return;
    sketch.svg.remove();
    sketch = buildSketch(media, orientation.matches ? portrait : landscape);
    sketch.strokes.forEach(({ path }) => setDrawn(path, 1));
  });

  if (!animate) {
    showEndState();
    return { play: () => Promise.resolve() };
  }

  hero.classList.add('is-intro');
  sketch.strokes.forEach(({ path }) => setDrawn(path, 0));
  sign.strokes.forEach((path) => setDrawn(path, 0));

  const play = (pen: PenHandle | null): Promise<void> => {
    if (!pen) {
      showEndState();
      return Promise.resolve();
    }
    let ended = () => {};
    const done = new Promise<void>((resolve) => (ended = resolve));

    const outline = sketch.strokes.filter((stroke) => stroke.outline);
    const inner = sketch.strokes.filter((stroke) => !stroke.outline);
    const toLegs = (svg: SVGSVGElement, paths: SVGPathElement[], seconds: number): Leg[] => {
      const totals = paths.map((path) => path.getTotalLength());
      const sum = totals.reduce((a, b) => a + b, 0);
      return paths.map((path, index) => ({ svg, path, total: totals[index], duration: (seconds * totals[index]) / sum }));
    };
    const sketchLegs = toLegs(sketch.svg, outline.map(({ path }) => path), SKETCH_SECONDS);
    const slots = schedule([...sketchLegs, ...toLegs(sign.svg, sign.strokes, SIGNATURE_SECONDS)]);
    const duration = slots[slots.length - 1].end;

    // inner lines follow in the pen's wake: each starts when the pen passes nearest to it
    const wake = slots.slice(0, sketchLegs.length).flatMap((slot) =>
      [0, 0.25, 0.5, 0.75, 1].map((f) => ({ time: slot.drawStart + f * slot.leg.duration, point: slot.leg.path.getPointAtLength(f * slot.leg.total) })),
    );
    const sketchEnd = slots[sketchLegs.length - 1].end;

    const timeline = gsap.timeline();
    for (const { path } of inner) {
      const start = path.getPointAtLength(0);
      const nearest = wake.reduce((best, sample) =>
        Math.hypot(sample.point.x - start.x, sample.point.y - start.y) < Math.hypot(best.point.x - start.x, best.point.y - start.y) ? sample : best,
      );
      const seconds = gsap.utils.clamp(0.2, 0.7, (path.getTotalLength() * sketch.scale()) / INNER_PX_PER_SECOND);
      timeline.to(path, { strokeDashoffset: 0, duration: seconds, ease: 'power1.inOut' }, Math.min(nearest.time, sketchEnd - seconds));
    }

    let current = 0;
    const proxy = { t: 0 };
    timeline.to(
      proxy,
      {
        t: duration,
        duration,
        ease: 'none',
        onUpdate: () => {
          while (current < slots.length - 1 && proxy.t >= slots[current].end) {
            setDrawn(slots[current].leg.path, 1);
            current += 1;
          }
          const slot = slots[current];
          if (proxy.t < slot.drawStart && slot.drawStart > slot.travelStart) {
            const from = current > 0 ? toClient(slots[current - 1].leg, 1) : new DOMPoint(window.innerWidth * 0.95, window.innerHeight * 0.15);
            const to = toClient(slot.leg, 0);
            const f = (proxy.t - slot.travelStart) / (slot.drawStart - slot.travelStart);
            pen.setState({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, lift: Math.sin(Math.PI * f), visible: true });
            return;
          }
          const f = Math.min((proxy.t - slot.drawStart) / slot.leg.duration, 1);
          const point = toClient(slot.leg, f);
          const ahead = toClient(slot.leg, f + 0.02);
          setDrawn(slot.leg.path, f);
          pen.setState({ x: point.x, y: point.y, angle: Math.atan2(ahead.y - point.y, ahead.x - point.x), lift: 0, visible: true });
        },
      },
      0,
    );

    const lastLeg = slots[slots.length - 1].leg;
    const impact = data === portrait ? IMPACT_PORTRAIT : IMPACT_LANDSCAPE;
    const impactClient = () => {
      const rect = media.getBoundingClientRect();
      return new DOMPoint(rect.left + rect.width * impact.x, rect.top + rect.height * impact.y);
    };

    // the offer and facts arrive as soon as the name is signed
    timeline.fromTo(copy, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, ease: 'expo.out' }, duration);

    // after signing, the lifted pen moves over the courtyard and holds while a drop gathers on the nib
    let from = new DOMPoint();
    const hover = { f: 0 };
    timeline.to(hover, {
      f: 1,
      duration: 0.6,
      ease: 'power2.inOut',
      onStart: () => {
        setDrawn(lastLeg.path, 1);
        from = toClient(lastLeg, 1);
      },
      onUpdate: () => {
        const to = impactClient();
        pen.setState({ x: from.x + (to.x - from.x) * hover.f + DROP_OFFSET.x * hover.f, y: from.y + (to.y - from.y) * hover.f + DROP_OFFSET.y * hover.f, lift: Math.min(hover.f * 2, 1) });
      },
    }, duration);

    // the drop and its shadow start apart and meet at impact: the fall reads without tilting the sheet
    const drop = document.createElement('span');
    const shadow = document.createElement('span');
    drop.className = 'hero__drop';
    shadow.className = 'hero__drop-shadow';
    let sources: Promise<void> | null = null;
    const loadSources = () =>
      (sources ??= Promise.all([rasterize(sketch.svg), loadImage(`${import.meta.env.BASE_URL}media/${data === portrait ? 'P1m' : 'P1'}-mask.webp`)]).then(([lines, mask]) => {
        if (photo) pen.ripple.setSources(photo, mask, lines);
      }));

    // the drop waits for the ripple textures; without them the intro ends on the developed photo
    timeline.call(() => {
      timeline.pause();
      loadSources().then(
        () => timeline.resume(),
        () => {
          timeline.kill();
          finish();
        },
      );
    }, undefined, '>');

    const fall = { f: 0 };
    const placeDrop = () => {
      const at = impactClient();
      const k = 1 - fall.f;
      shadow.style.transform = `translate(${at.x + SHADOW_OFFSET.x * k}px, ${at.y + SHADOW_OFFSET.y * k}px) translate(-50%, -50%) scale(${0.7 + 0.3 * fall.f})`;
      shadow.style.opacity = String(0.45 + 0.35 * fall.f);
      drop.style.transform = `translate(${at.x + DROP_OFFSET.x * k}px, ${at.y + DROP_OFFSET.y * k}px) translate(-50%, -50%) scale(${1.18 - 0.18 * fall.f})`;
    };
    timeline.to(fall, {
      f: 1,
      duration: 0.45,
      ease: 'power2.in',
      delay: 0.15,
      onStart: () => {
        document.body.append(shadow, drop);
        placeDrop();
      },
      onUpdate: placeDrop,
    }, '>');

    // impact: the GL quad takes over the lines and the ripple front develops the photo
    const wave = { radius: 0 };
    const reach = () => {
      const rect = media.getBoundingClientRect();
      const aspect = rect.width / rect.height;
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => Math.hypot((x - impact.x) * aspect, y - impact.y));
      return Math.max(...corners) + 0.32;
    };
    timeline.to(wave, {
      radius: reach,
      duration: 2.4,
      ease: 'power2.out',
      onStart: () => {
        drop.remove();
        shadow.remove();
        hero.classList.add('is-rippling');
        pen.ripple.setState({ rect: media.getBoundingClientRect(), impact, radius: 0, visible: true });
        sketch.svg.style.opacity = '0';
      },
      onUpdate: () => pen.ripple.setState({ rect: media.getBoundingClientRect(), radius: wave.radius }),
    }, '>');

    let exitFrom = new DOMPoint();
    const exit = { f: 0 };
    timeline.to(
      exit,
      {
        f: 1,
        duration: 1,
        ease: 'power2.in',
        onStart: () => {
          const at = impactClient();
          exitFrom = new DOMPoint(at.x + DROP_OFFSET.x, at.y + DROP_OFFSET.y);
        },
        onUpdate: () => pen.setState({ x: exitFrom.x + window.innerWidth * 0.4 * exit.f, y: exitFrom.y - window.innerHeight * 0.7 * exit.f, lift: 1 }),
        onComplete: () => pen.setState({ visible: false }),
      },
      '<0.15',
    );

    // the copy turns ivory over its scrim once the wave has crossed the lower edge
    timeline.call(() => hero.classList.add('is-lit'), undefined, '<0.3');

    const finish = () => {
      gsap.set([sketch.svg, ...copy], { clearProps: 'opacity,transform' });
      drop.remove();
      shadow.remove();
      showEndState();
      hero.classList.remove('is-rippling');
      pen.setState({ visible: false });
      pen.ripple.setState({ visible: false });
      ended();
    };
    timeline.eventCallback('onComplete', finish);

    // the lines texture is ready long before impact: the sketch is finished while the pen signs
    timeline.call(loadSources, undefined, sketchEnd + 0.05);
    return done;
  };

  return { play };
};
