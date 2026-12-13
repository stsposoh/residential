/**
 * @file: pen.ts
 * @description: Hero intro: the pen traces the sketch of the complex (aligned to P1), signs the name, then the copy appears; reduced motion and no-WebGL get the end state
 * @dependencies: gsap, ../data/hero-sketch*.json, ../data/signature-hero.json, ../gl/hero-pen (PenState), index.html (.hero__media, .hero__title)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import landscape from '../data/hero-sketch.json';
import portrait from '../data/hero-sketch-portrait.json';
import signature from '../data/signature-hero.json';
import type { PenState } from '../gl/hero-pen';

type SketchData = typeof landscape;
interface PenHandle {
  setState(next: Partial<PenState>): void;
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
const SKETCH_SECONDS = 2.4;
const SIGNATURE_SECONDS = 1.4;
const STROKE_PX = 1.25;
const TRAVEL_PX_PER_SECOND = 6000;
// strokes that start where the last one ended continue without a lift
const CONTIGUOUS_PX = 10;
const INNER_PX_PER_SECOND = 1400;

const svgElement = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>) => {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};

const addStroke = (parent: SVGElement, d: string) => {
  const path = svgElement('path', { d, pathLength: 1, 'stroke-dasharray': '1 1' });
  parent.append(path);
  return path;
};

const setDrawn = (path: SVGPathElement, amount: number) => {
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
    const travel = !previous ? 0.5 : gap < CONTIGUOUS_PX ? 0 : gsap.utils.clamp(0.04, 0.1, gap / TRAVEL_PX_PER_SECOND);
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
  if (!hero || !media || !title) return { play: () => undefined };

  const data = window.matchMedia(PORTRAIT_QUERY).matches ? portrait : landscape;
  const sketch = buildSketch(media, data);
  const sign = buildSignature(title);
  const photo = media.querySelector('img');
  const copy = hero.querySelectorAll('.hero__offer, .hero__facts');

  const showEndState = () => {
    sketch.strokes.forEach(({ path }) => setDrawn(path, 1));
    sign.strokes.forEach((path) => setDrawn(path, 1));
    hero.classList.remove('is-intro');
    hero.classList.add('is-developed');
  };

  if (!animate) {
    showEndState();
    return { play: () => undefined };
  }

  hero.classList.add('is-intro');
  sketch.strokes.forEach(({ path }) => setDrawn(path, 0));
  sign.strokes.forEach((path) => setDrawn(path, 0));

  const play = (pen: PenHandle | null) => {
    if (!pen) {
      showEndState();
      return;
    }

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
    let origin = new DOMPoint();
    const exit = { x: 0, y: 0, lift: 0 };
    timeline.to(exit, {
      lift: 1,
      x: window.innerWidth * 0.35,
      y: -window.innerHeight * 0.6,
      duration: 0.9,
      ease: 'power2.in',
      onStart: () => {
        setDrawn(lastLeg.path, 1);
        origin = toClient(lastLeg, 1);
      },
      onUpdate: () => pen.setState({ x: origin.x + exit.x, y: origin.y + exit.y, lift: exit.lift }),
      onComplete: () => pen.setState({ visible: false }),
    });

    // stand-in for the ink drop and ripple (task 3.2): the photo develops under the lines
    timeline.to(photo, { opacity: 1, duration: 1.2, ease: 'power2.out' }, '<0.2');
    timeline.to(sketch.svg, { opacity: 0.35, duration: 1.2, ease: 'power2.out' }, '<');
    timeline.fromTo(copy, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, ease: 'expo.out' }, '<0.4');
    timeline.eventCallback('onComplete', () => {
      gsap.set([photo, sketch.svg, ...copy], { clearProps: 'opacity,transform' });
      showEndState();
    });
  };

  return { play };
};
