/**
 * @file: ways.ts
 * @description: "Three ways to live": on wide screens the stage sticks while scroll slides the strip of panels across, centring each in turn, with the videos bent onto a cylinder by the ways pass; narrow screens swipe a flat carousel. Videos play only in view.
 * @dependencies: gsap, gsap/ScrollTrigger, ../gl/scene-ways, page.css (.ways, --strip-x, .is-curved), index.html (.ways__strip, .way, [data-collection])
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWaysScene } from '../gl/scene-ways';

// must match the media query of the sticky strip in page.css
const WIDE_QUERY = '(min-width: 768px)';

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

export const initWays = ({ animate, gl }: { animate: boolean; gl: boolean }): void => {
  const section = document.querySelector<HTMLElement>('.ways');
  const strip = section?.querySelector<HTMLElement>('.ways__strip');
  if (!section || !strip) return;
  const panels = [...strip.querySelectorAll<HTMLElement>('.way')];
  const videos = panels.flatMap((panel) => panel.querySelector<HTMLVideoElement>('.way__video') ?? []);

  // the residences section (5.2) reads the collection to preset its filter
  section.querySelectorAll<HTMLAnchorElement>('[data-collection]').forEach((link) =>
    link.addEventListener('click', () => document.dispatchEvent(new CustomEvent('residences:collection', { detail: link.dataset.collection }))),
  );
  if (!animate) return;

  const observer = new IntersectionObserver((entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      const video = target as HTMLVideoElement;
      if (!isIntersecting) {
        video.pause();
        return;
      }
      video.preload = 'auto';
      video.play().catch(() => undefined);
    }),
  );
  videos.forEach((video) => observer.observe(video));

  const wide = window.matchMedia(WIDE_QUERY);
  let scene: ReturnType<typeof createWaysScene> | null = null;
  // the posters load as textures, so the pass is built only as the section comes near
  if (gl) {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 200%',
      once: true,
      onEnter: () => {
        scene = createWaysScene({ videos, wide, onActive: (active) => section.classList.toggle('is-curved', active) });
      },
    });
  }

  gsap.matchMedia().add(WIDE_QUERY, () => {
    let from = 0;
    let to = 0;
    const measure = () => {
      const centre = strip.parentElement!.clientWidth / 2;
      const first = panels[0];
      const last = panels[panels.length - 1];
      from = centre - (first.offsetLeft + first.offsetWidth / 2);
      to = centre - (last.offsetLeft + last.offsetWidth / 2);
    };
    const slide = (progress: number) => strip.style.setProperty('--strip-x', `${from + (to - from) * progress}px`);
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      onRefresh: (self) => {
        measure();
        slide(self.progress);
      },
      onUpdate: ({ progress }) => slide(progress),
    });
    // the pass takes over at 'top center' with the panels still flat, so the hand-off is invisible; the bend comes in
    // as the stage sticks and goes out as it leaves
    ScrollTrigger.create({
      trigger: section,
      start: 'top center',
      end: 'bottom center',
      onUpdate: (self) => {
        const ramp = window.innerHeight / 2 / (self.end - self.start);
        scene?.setBend(smoothstep(0, ramp, self.progress) * (1 - smoothstep(1 - ramp, 1, self.progress)));
      },
    });
    return () => strip.style.removeProperty('--strip-x');
  });
};
