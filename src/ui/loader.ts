/**
 * @file: loader.ts
 * @description: Ink loader whose hairline tracks the hero-critical assets (fonts, P1, paper texture, pen model); the rest streams later
 * @dependencies: index.html (.loader, .hero__media img), public/media, public/model
 * @created: 2026-12-13
 */
const base = import.meta.env.BASE_URL;

const fetchFully = (url: string) => fetch(url).then((response) => response.arrayBuffer());

export const runLoader = async (): Promise<void> => {
  const loader = document.querySelector<HTMLElement>('.loader');
  if (!loader) return;

  const hero = document.querySelector<HTMLImageElement>('.hero__media img');
  const tasks: Promise<unknown>[] = [
    document.fonts.load('1em Zodiak'),
    document.fonts.load('1em Switzer'),
    document.fonts.load('1em "Mrs Saint Delafield"'),
    hero ? hero.decode() : Promise.resolve(),
    fetchFully(`${base}media/P0-paper.webp`),
    fetchFully(`${base}model/pen.glb`),
  ];

  let settled = 0;
  await Promise.allSettled(
    tasks.map((task) =>
      task.finally(() => {
        settled += 1;
        loader.style.setProperty('--progress', String(settled / tasks.length));
      }),
    ),
  );

  loader.classList.add('is-done');
};
