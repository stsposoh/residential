/**
 * @file: timeline.ts
 * @description: Master section map: each section's data-gl names the WebGL pass shown while it holds the viewport centre
 * @dependencies: gsap/ScrollTrigger, ../gl/renderer, index.html (main > section[data-gl])
 * @created: 2026-12-13
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { setActivePass } from '../gl/renderer';

export const initTimeline = (): void => {
  document.querySelectorAll<HTMLElement>('main > section').forEach((section) => {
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
