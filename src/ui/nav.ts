/**
 * @file: nav.ts
 * @description: Switches the fixed nav between paper and ink themes by the section under it
 * @dependencies: index.html (.nav, .theme-paper)
 * @created: 2026-12-13
 */
export const initNav = (): void => {
  const nav = document.querySelector<HTMLElement>('.nav');
  if (!nav) return;

  const paperSections = new Set<Element>();

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) paperSections.add(entry.target);
        else paperSections.delete(entry.target);
      }
      nav.dataset.theme = paperSections.size ? 'paper' : 'ink';
    },
    // band behind the nav; starts 1px down because a section ending exactly at the viewport top still counts as intersecting
    { rootMargin: '-1px 0px -96% 0px' },
  );

  document.querySelectorAll('.theme-paper').forEach((section) => observer.observe(section));
};
