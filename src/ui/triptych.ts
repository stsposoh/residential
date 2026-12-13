/**
 * @file: triptych.ts
 * @description: Interiors triptych: on wide screens the triptych sticks while the centre frame grows to near full-bleed and the side frames drift outward and down; narrow screens open each frame as it crosses the viewport
 * @dependencies: gsap, gsap/ScrollTrigger, ./reveal (growOnScroll), page.css (.triptych, --grow, --settle, --dx, --dy), index.html (.triptych__track)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { growOnScroll } from './reveal';

// must match the media query of the sticky triptych in page.css
const WIDE_QUERY = '(min-width: 768px)';

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

export const initTriptych = ({ animate }: { animate: boolean }): void => {
  const track = document.querySelector<HTMLElement>('.triptych__track');
  const triptych = track?.querySelector<HTMLElement>('.triptych');
  const centre = triptych?.querySelector<HTMLElement>('.triptych__frame--centre');
  if (!animate || !track || !triptych || !centre) return;

  gsap.matchMedia().add({ wide: WIDE_QUERY, narrow: `not ${WIDE_QUERY}` }, (context) => {
    if (context.conditions?.narrow) {
      triptych.querySelectorAll<HTMLElement>('.media').forEach(growOnScroll);
      return;
    }
    // the grown frame centres on the viewport, measured from the stuck layout (the triptych fills the screen from its top)
    const measure = () => {
      triptych.style.setProperty('--dx', `${triptych.clientWidth / 2 - (centre.offsetLeft + centre.offsetWidth / 2)}px`);
      triptych.style.setProperty('--dy', `${window.innerHeight / 2 - (centre.offsetTop + centre.offsetHeight / 2)}px`);
    };
    ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      onRefresh: measure,
      onUpdate: ({ progress }) => {
        triptych.style.setProperty('--grow', String(smoothstep(0.1, 0.75, progress)));
        triptych.style.setProperty('--note', String(smoothstep(0.75, 0.9, progress)));
      },
    });
    // the media settle while the triptych scrolls into place
    ScrollTrigger.create({
      trigger: track,
      start: 'top bottom',
      end: 'top top',
      onUpdate: ({ progress }) => triptych.style.setProperty('--settle', String(progress)),
    });
    return () => ['--dx', '--dy', '--grow', '--note', '--settle'].forEach((name) => triptych.style.removeProperty(name));
  });
};
