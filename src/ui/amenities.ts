/**
 * @file: amenities.ts
 * @description: Amenities: the camera rises off the night tower to CAM-TOP over the quarter at dusk, brass pins stand on the six places (projected from the scene each update) and open a photo card on hover, focus or tap; narrow screens, reduced motion and the no-WebGL path keep the static top view and the list
 * @dependencies: gsap/ScrollTrigger, three (Vector3), index.html (.amenities, .amenities__stage, .amenity), page.css (.pin, .amenity-card)
 * @created: 2026-12-13
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type Camera, Vector3 } from 'three';

interface TopHandle {
  camera: Camera;
  setTop(progress: number): void;
}

// world anchors in list order: café, playground, sports court, spa and pool, rooftop garden, parking
const ANCHORS: [number, number, number][] = [
  [-28, 3, 50],
  [-72, 1, 22],
  [70, 1, -100],
  [40, 4, -32],
  [178, 93, -50],
  [-110, 1, 60],
];
// pins whose label reads to the left, clear of a neighbour
const LABEL_LEFT = new Set([5]);
// must match the media query of the live stage in page.css
const WIDE_QUERY = '(min-width: 1024px)';
// share of the rise after which the pins stand up
const PINS_FROM = 0.92;
// how far the stage may scroll up before the pins close
const LEAVE_PX = -40;

export const initAmenities = ({ complex, animate }: { complex: Promise<TopHandle | null> | null; animate: boolean }): void => {
  const section = document.querySelector<HTMLElement>('.amenities');
  const stage = section?.querySelector<HTMLElement>('.amenities__stage');
  const items = section ? [...section.querySelectorAll<HTMLElement>('.amenity')] : [];
  // reduced motion keeps the static top view and the list, like narrow screens
  if (!section || !stage || !items.length || !complex || !animate) return;

  const layer = document.createElement('div');
  layer.className = 'amenities__pins';
  const card = document.createElement('div');
  card.className = 'amenity-card';
  card.id = 'amenity-card';
  card.hidden = true;
  const cardMedia = document.createElement('div');
  cardMedia.className = 'amenity-card__media';
  const cardImage = document.createElement('img');
  cardImage.alt = '';
  cardMedia.append(cardImage);
  const cardTitle = document.createElement('h3');
  cardTitle.className = 'amenity-card__title';
  const cardText = document.createElement('p');
  cardText.id = 'amenity-card-text';
  card.append(cardMedia, cardTitle, cardText);

  const pins = items.map((item, index) => {
    const title = item.querySelector('.amenity__title')?.textContent?.trim() ?? '';
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = LABEL_LEFT.has(index) ? 'pin pin--left' : 'pin';
    pin.style.setProperty('--index', String(index));
    pin.setAttribute('aria-controls', card.id);
    pin.setAttribute('aria-expanded', 'false');
    pin.setAttribute('aria-describedby', cardText.id);
    const stem = document.createElement('span');
    stem.className = 'pin__stem';
    const head = document.createElement('span');
    head.className = 'pin__head';
    head.textContent = String(index + 1);
    stem.setAttribute('aria-hidden', 'true');
    head.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'pin__label';
    label.textContent = title;
    pin.append(stem, head, label);
    return pin;
  });
  layer.append(...pins, card);
  stage.append(layer);
  // the live stage is taller than the static section: it goes live now, not when the model lands, so nothing below jumps
  section.classList.add('is-live');

  complex.then((handle) => {
    if (!handle) {
      section.classList.remove('is-live');
      layer.remove();
      ScrollTrigger.refresh();
      return;
    }
    const wide = window.matchMedia(WIDE_QUERY);

    const canvas = document.querySelector<HTMLCanvasElement>('.gl-canvas');
    const points = ANCHORS.map((anchor) => new Vector3(...anchor));
    const projected = new Vector3();
    let open = -1;
    let rise = 0;
    let shown = false;

    const project = () => {
      // the canvas is fixed and the stage sticks, then scrolls away: pins follow the canvas, in stage coordinates
      const box = stage.getBoundingClientRect();
      const width = canvas?.clientWidth ?? window.innerWidth;
      const height = canvas?.clientHeight ?? window.innerHeight;
      points.forEach((point, index) => {
        projected.copy(point).project(handle.camera);
        const x = (projected.x * 0.5 + 0.5) * width - box.left;
        const y = (-projected.y * 0.5 + 0.5) * height - box.top;
        pins[index].style.transform = `translate(${x}px, ${y}px)`;
      });
      return box.top;
    };

    const openCard = (index: number) => {
      if (index === open) return;
      const item = items[index];
      const image = item.querySelector('img');
      open = index;
      pins.forEach((pin, i) => pin.setAttribute('aria-expanded', String(i === index)));
      cardImage.src = image?.currentSrc || image?.src || '';
      cardImage.alt = image?.alt ?? '';
      cardTitle.textContent = item.querySelector('.amenity__title')?.textContent ?? '';
      cardText.textContent = item.querySelector('p')?.textContent ?? '';
      card.hidden = false;
      // restart the open transition for the new place
      card.classList.remove('is-open');
      void card.offsetWidth;
      card.classList.add('is-open');
    };

    const closeCard = () => {
      open = -1;
      card.classList.remove('is-open');
      card.hidden = true;
      pins.forEach((pin) => pin.setAttribute('aria-expanded', 'false'));
    };

    const setShown = (next: boolean) => {
      if (next === shown) return;
      shown = next;
      section.classList.toggle('is-pinned', next);
      if (next && open < 0) openCard(0);
      if (!next) closeCard();
    };

    pins.forEach((pin, index) => {
      pin.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && openCard(index));
      pin.addEventListener('focus', () => openCard(index));
      pin.addEventListener('click', () => openCard(index));
    });
    layer.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && open >= 0) closeCard();
    });

    const apply = () => {
      if (!wide.matches) {
        setShown(false);
        return;
      }
      handle.setTop(rise);
      const top = project();
      // they close as soon as the stage starts to scroll away, before its edge cuts through them
      setShown(rise >= PINS_FROM && top > LEAVE_PX);
    };

    // the camera rises while the section comes up over the residences, and settles as the stage sticks
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'top top',
      onUpdate: ({ progress }) => {
        rise = progress;
        apply();
      },
      onRefresh: ({ progress }) => {
        rise = progress;
        apply();
      },
    });
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom top',
      onUpdate: apply,
    });
    window.addEventListener('resize', apply);
  });
};
