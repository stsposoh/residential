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

const initFlood = (hero: HTMLElement, ink: Promise<InkHandle | null>) => {
  let handle: InkHandle | null = null;
  let progress = 0;
  const apply = () => {
    handle?.setState({ target: hero, progress: progress < 1 ? progress : 0 });
    // the DOM takes over once covered; without the GL pass this is a plain cut halfway through
    const inked = progress >= (handle ? 1 : 0.5);
    // the front reaches the nav band well before the box is covered
    const underNav = progress >= (handle ? 0.78 : 0.5);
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

export const initTimeline = ({ ink }: { ink: Promise<InkHandle | null> | null }): void => {
  const hero = document.querySelector<HTMLElement>('.hero');
  if (hero && ink) initFlood(hero, ink);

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
