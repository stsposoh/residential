/**
 * @file: reveal.ts
 * @description: Motion grammar: heading reveal (caps rise from a line mask, the script word writes itself, the lead fades in by line), media that open from an inset frame while crossing the viewport, and the ragged ink edge of paper sections
 * @dependencies: gsap, gsap/ScrollTrigger, gsap/SplitText, ../data/script-words.json, ./pen (SVG helpers), index.html (.heading, [data-grow], .section.theme-paper)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import scriptWords from '../data/script-words.json';
import { refreshNavTheme } from './nav';
import { addStroke, setDrawn, svgElement } from './pen';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface WordData {
  text: string;
  width: number;
  height: number;
  x: number;
  baseline: number;
  fontSize: number;
  brush: number;
  strokes: { d: string; length: number }[];
}

const WORDS = scriptWords as Record<string, WordData>;
const RISE_SECONDS = 0.9;
const STAGGER_SECONDS = 0.08;
const WRITE_SECONDS = 0.8;
const LINE_SECONDS = 0.6;
// scroll spans over which a paper section's top edge settles and its bottom edge floods (page.css: --edge-in, --edge-out)
const EDGE_IN = { start: 'top bottom', end: 'top 30%' };
const EDGE_OUT = { start: 'bottom 70%', end: 'bottom top' };

// must match --edge on .section.theme-paper in page.css (40svh)
const EDGE_SVH = 0.4;
const NAV_BAND_PX = 80;

let maskCount = 0;

/** Lays the word's centre-line strokes over the script span, baseline to baseline; the span's own glyphs turn transparent but stay as the accessible text. */
export const buildScript = (span: HTMLElement) => {
  const word = WORDS[span.textContent?.trim() ?? ''];
  if (!word) return null;

  const probe = document.createElement('span');
  probe.style.cssText = 'display: inline-block; width: 0; height: 0; vertical-align: baseline';
  span.append(probe);
  const fontSize = parseFloat(getComputedStyle(span).fontSize);
  const box = span.getBoundingClientRect();
  const baseline = (probe.getBoundingClientRect().bottom - box.top) / fontSize;
  probe.remove();

  maskCount += 1;
  const id = `script-mask-${maskCount}`;
  const svg = svgElement('svg', { class: 'heading__write', viewBox: `0 0 ${word.width} ${word.height}`, 'aria-hidden': 'true' });
  svg.style.left = `${-word.x / word.fontSize}em`;
  svg.style.top = `${baseline - word.baseline / word.fontSize}em`;
  svg.style.width = `${word.width / word.fontSize}em`;
  const mask = svgElement('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: word.width, height: word.height });
  const brush = svgElement('g', { fill: 'none', stroke: '#fff', 'stroke-width': word.brush, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  mask.append(brush);
  const defs = svgElement('defs', {});
  defs.append(mask);
  const text = svgElement('text', { x: word.x, y: word.baseline, 'font-size': word.fontSize, mask: `url(#${id})` });
  text.textContent = word.text;
  svg.append(defs, text);
  span.append(svg);
  span.classList.add('is-written');

  const total = word.strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  const strokes = word.strokes.map((stroke) => ({ path: addStroke(brush, stroke.d), share: stroke.length / total }));
  strokes.forEach(({ path }) => setDrawn(path, 0));
  return strokes;
};

/**
 * Prepares a heading's reveal and returns `play`, which runs it once. The lead that follows the heading (if any) fades in by line afterwards.
 */
export const createHeadingReveal = (heading: HTMLElement) => {
  const caps = [...heading.querySelectorAll<HTMLElement>('.heading__caps')].map((line) => {
    const rise = document.createElement('span');
    rise.className = 'heading__rise';
    rise.append(...line.childNodes);
    line.append(rise);
    return rise;
  });
  const scripts = [...heading.querySelectorAll<HTMLElement>('.heading__script')];
  const strokes = scripts.flatMap((span) => buildScript(span) ?? []);
  const lead = heading.nextElementSibling?.classList.contains('lead') ? (heading.nextElementSibling as HTMLElement) : null;
  const unwritten = scripts.filter((span) => !span.classList.contains('is-written'));

  // only the bottom edge clips, and only while rising: a comma may hang below the line box
  const lines = caps.map((rise) => rise.parentElement!);
  gsap.set(lines, { clipPath: 'inset(-0.5em -0.5em 0 -0.5em)' });
  gsap.set(caps, { yPercent: 110 });
  if (unwritten.length) gsap.set(unwritten, { opacity: 0 });
  if (lead) gsap.set(lead, { opacity: 0 });

  let played = false;
  return () => {
    if (played) return;
    played = true;
    const timeline = gsap.timeline();
    timeline.to(caps, { yPercent: 0, duration: RISE_SECONDS, stagger: STAGGER_SECONDS, ease: 'expo.out', onComplete: () => gsap.set(lines, { clearProps: 'clipPath' }) });
    let at = RISE_SECONDS * 0.6;
    for (const { path, share } of strokes) {
      const seconds = WRITE_SECONDS * share;
      timeline.to(path, { strokeDashoffset: 0, duration: seconds, ease: 'none' }, at);
      at += seconds;
    }
    if (unwritten.length) timeline.to(unwritten, { opacity: 1, duration: WRITE_SECONDS, ease: 'power1.out' }, RISE_SECONDS * 0.6);
    if (lead) {
      gsap.set(lead, { opacity: 1 });
      const split = SplitText.create(lead, { type: 'lines' });
      timeline.from(split.lines, { opacity: 0, y: 12, duration: LINE_SECONDS, stagger: STAGGER_SECONDS, ease: 'power2.out', onComplete: () => split.revert() }, at);
    }
  };
};

/** Opens a frame from an inset while it crosses the viewport, the media inside settling from 1.15. */
export const growOnScroll = (frame: HTMLElement) => {
  const media = frame.querySelector('img, video');
  const timeline = gsap.timeline({ scrollTrigger: { trigger: frame, start: 'top bottom', end: 'center center', scrub: true } });
  timeline.fromTo(frame, { clipPath: 'inset(12%)' }, { clipPath: 'inset(0%)', ease: 'none' }, 0);
  if (media) timeline.fromTo(media, { scale: 1.15 }, { scale: 1, ease: 'none' }, 0);
};

const initEdge = (section: HTMLElement) => {
  const scrub = (property: string, range: { start: string; end: string }, from: number, to: number) =>
    ScrollTrigger.create({
      trigger: section,
      ...range,
      onUpdate: ({ progress }) => section.style.setProperty(property, String(from + (to - from) * progress)),
      onRefresh: ({ progress }) => section.style.setProperty(property, String(from + (to - from) * progress)),
    });
  scrub('--edge-in', EDGE_IN, 0, 1);
  scrub('--edge-out', EDGE_OUT, 0, 1);
  // the flooded bottom edge is ink on screen while the box is still under the nav: the nav turns ink once the ragged
  // edge (its middle) has passed the nav band
  ScrollTrigger.create({
    trigger: section,
    ...EDGE_OUT,
    onUpdate: ({ progress }) => {
      const edge = EDGE_SVH * window.innerHeight;
      const paperEnd = section.getBoundingClientRect().bottom - (0.5 - 0.9 * (1 - progress)) * edge - edge * 0.5;
      const inked = paperEnd < NAV_BAND_PX;
      if (inked !== section.classList.contains('is-nav-ink')) {
        section.classList.toggle('is-nav-ink', inked);
        refreshNavTheme();
      }
    },
  });
};

/** Wires every heading not claimed by a section timeline (data-reveal="manual"), every [data-grow] frame and the paper edges. */
export const initReveals = ({ animate }: { animate: boolean }): void => {
  if (!animate) return;
  document.querySelectorAll<HTMLElement>('.section.theme-paper').forEach(initEdge);
  document.querySelectorAll<HTMLElement>('[data-grow]').forEach(growOnScroll);
  document.fonts.ready.then(() => {
    document.querySelectorAll<HTMLElement>('.heading:not([data-reveal="manual"])').forEach((heading) => {
      const play = createHeadingReveal(heading);
      ScrollTrigger.create({ trigger: heading, start: 'top 85%', once: true, onEnter: play });
    });
  });
};
