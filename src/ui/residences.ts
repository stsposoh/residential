/**
 * @file: residences.ts
 * @description: Residences: a floor picker for Foundry Tower (a stack of floor buttons that doubles as the tower diagram, plus hover and tap on the 3D tower), the homes on the chosen floor filtered by type, and a self-drawing plan of the chosen home
 * @dependencies: gsap, gsap/ScrollTrigger, ../data/residences.json, ../data/plans, ./pen (SVG helpers), index.html (.residences, .chips, .picker), page.css (.picker, .tower, .unit, .plan)
 * @created: 2026-12-13
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import residences from '../data/residences.json';
import { type HomeType, PLANS } from '../data/plans';
import { addStroke, setDrawn, svgElement } from './pen';

interface Unit {
  id: string;
  floor: number;
  type: HomeType;
  bedrooms: number;
  area: number;
  outdoor: string;
  price: number;
  sold: boolean;
}

interface TowerHandle {
  setResidences(active: boolean): void;
  setNightWindows(amount: number): void;
  setFloors(hover: number | null, chosen: number | null): void;
  pickFloor(clientX: number, clientY: number): number | null;
  setReveal(next: number, dim?: number): void;
}

type Filter = HomeType | 'all';

const UNITS = residences.units as Unit[];
const FLOORS = residences.floors;
// floors of each collection on the "Three ways to live" panels
const COLLECTIONS: Record<string, [number, number]> = { garden: [1, 3], city: [4, 12], sky: [13, FLOORS] };
const TYPE_LABEL: Record<HomeType, string> = { studio: 'Studio', '1br': '1 bedroom', '2br': '2 bedrooms', '3br': '3 bedrooms', penthouse: 'Penthouse' };
const WINDOWS_SECONDS = 2.4;
// must match the media query of the side panel in page.css
const WIDE_QUERY = '(min-width: 1024px)';

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

const money = (value: number) => `$${value.toLocaleString('en-US')}`;

const element = <K extends keyof HTMLElementTagNameMap>(name: K, className: string, text?: string) => {
  const node = document.createElement(name);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const matches = (unit: Unit, filter: Filter) => filter === 'all' || unit.type === filter;

/** Draws a home's plan: outer wall, partitions, fittings, then the outdoor space and the room labels. */
const drawPlan = (figure: HTMLElement, unit: Unit, animate: boolean) => {
  const plan = PLANS[unit.type];
  const pad = 0.6;
  const svg = svgElement('svg', { viewBox: `${-pad} ${-pad} ${plan.width + pad * 2} ${plan.height + pad * 2}`, role: 'img', 'aria-label': `Plan of home ${unit.id}` });
  // one CSS pixel in plan units, for line widths and labels: non-scaling strokes break the pathLength draw-on
  const px = (plan.width + pad * 2) / Math.max(figure.clientWidth, 240);
  svg.style.setProperty('--px', String(px));
  const layer = (className: string) => {
    const group = svgElement('g', { class: className });
    svg.append(group);
    return group;
  };
  const lines = [layer('plan__outer'), layer('plan__walls'), layer('plan__fittings')].map((group, index) =>
    [plan.outer, plan.walls, plan.fittings][index].map((d) => addStroke(group, d)),
  );
  const outdoor = layer('plan__outdoor');
  plan.outdoor.forEach((d) => outdoor.append(svgElement('path', { d })));
  const labels = layer('plan__labels');
  const size = Math.min(12 * px, plan.width / 24);
  plan.rooms.forEach((room) => {
    const text = svgElement('text', { x: room.x, y: room.y, 'font-size': size, 'text-anchor': 'middle' });
    const name = svgElement('tspan', { x: room.x });
    name.textContent = room.name;
    const area = svgElement('tspan', { x: room.x, dy: size * 1.3, class: 'plan__area' });
    area.textContent = `${room.area.toFixed(1)} m²`;
    text.append(name, area);
    labels.append(text);
  });

  const caption = element('figcaption', 'plan__caption', `${unit.id} · ${TYPE_LABEL[unit.type]} · ${unit.area} m² · ${unit.outdoor}`);
  figure.replaceChildren(svg, caption);

  const all = lines.flat();
  if (!animate) {
    all.forEach((path) => setDrawn(path, 1));
    return;
  }
  all.forEach((path) => setDrawn(path, 0));
  const timeline = gsap.timeline();
  timeline.to(lines[0], { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' });
  timeline.to(lines[1], { strokeDashoffset: 0, duration: 0.45, stagger: 0.06, ease: 'power1.inOut' }, '-=0.2');
  timeline.to(lines[2], { strokeDashoffset: 0, duration: 0.35, stagger: 0.04, ease: 'power1.out' }, '-=0.2');
  timeline.from(outdoor, { opacity: 0, duration: 0.5 }, '-=0.1');
  timeline.from(labels.children, { opacity: 0, y: 0.2, duration: 0.4, stagger: 0.05 }, '<');
};

export const initResidences = ({ complex, animate }: { complex: Promise<TowerHandle | null> | null; animate: boolean }): void => {
  const section = document.querySelector<HTMLElement>('.residences');
  const picker = section?.querySelector<HTMLElement>('.picker');
  const chips = section?.querySelector<HTMLFieldSetElement>('.chips');
  const column = section?.querySelector<HTMLElement>('.residences__column');
  if (!section || !picker || !chips || !column) return;

  let filter: Filter = 'all';
  let chosen = 0;
  let hover: number | null = null;
  let unitId: string | null = null;
  let tower: TowerHandle | null = null;

  const stack = element('div', 'tower');
  stack.setAttribute('role', 'group');
  stack.setAttribute('aria-label', `Floors of ${residences.tower}`);
  const panel = element('div', 'floor-panel');
  const title = element('h3', 'floor-panel__title');
  const summary = element('p', 'floor-panel__summary');
  summary.setAttribute('aria-live', 'polite');
  const list = element('ul', 'units');
  const figure = element('figure', 'plan');
  panel.append(title, summary, list);
  picker.append(stack, panel, figure);

  const floorButtons = new Map<number, HTMLButtonElement>();
  for (let floor = FLOORS; floor >= 1; floor -= 1) {
    const button = element('button', 'tower__floor');
    button.type = 'button';
    button.dataset.floor = String(floor);
    button.append(element('span', 'tower__number', floor === 1 ? 'L' : String(floor)), element('span', 'tower__dots'));
    if (floor === 1) {
      button.disabled = true;
      button.setAttribute('aria-label', 'Ground floor: lobby and café');
    }
    floorButtons.set(floor, button);
    stack.append(button);
  }

  const available = (floor: number) => UNITS.filter((unit) => unit.floor === floor && !unit.sold && matches(unit, filter));
  const syncTower = () => tower?.setFloors(hover, chosen || null);

  const renderStack = () => {
    floorButtons.forEach((button, floor) => {
      if (floor === 1) return;
      const count = available(floor).length;
      button.dataset.available = String(count);
      button.querySelector('.tower__dots')!.textContent = '•'.repeat(count);
      button.setAttribute('aria-pressed', String(floor === chosen));
      // one Tab stop for the whole stack; the arrows move between floors
      button.tabIndex = floor === chosen ? 0 : -1;
      button.setAttribute('aria-label', `Floor ${floor}: ${count ? `${count} available` : 'none available'}`);
      button.classList.toggle('is-hover', floor === hover);
    });
  };

  const chooseUnit = (unit: Unit) => {
    unitId = unit.id;
    list.querySelectorAll<HTMLButtonElement>('.unit').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.id === unit.id)));
    drawPlan(figure, unit, animate);
  };

  const renderPanel = () => {
    const units = UNITS.filter((unit) => unit.floor === chosen && matches(unit, filter));
    const open = units.filter((unit) => !unit.sold);
    title.textContent = `Floor ${chosen}`;
    summary.replaceChildren(
      element('span', 'visually-hidden', `Floor ${chosen}: `),
      open.length ? `${open.length} of ${units.length} ${units.length === 1 ? 'home' : 'homes'} available` : 'All homes on this floor are taken',
    );
    list.replaceChildren(
      ...units.map((unit) => {
        const item = element('li', '');
        const button = element('button', 'unit');
        button.type = 'button';
        button.dataset.id = unit.id;
        button.append(
          element('span', 'unit__id', unit.id),
          element('span', 'unit__type', TYPE_LABEL[unit.type]),
          element('span', 'unit__area', `${unit.area} m²`),
          element('span', 'unit__price', unit.sold ? 'Taken' : `from ${money(unit.price)}`),
        );
        if (unit.sold) {
          button.classList.add('is-taken');
          button.setAttribute('aria-disabled', 'true');
        } else button.addEventListener('click', () => chooseUnit(unit));
        item.append(button);
        return item;
      }),
    );
    const next = open.find((unit) => unit.id === unitId) ?? open[0];
    if (next) chooseUnit(next);
    else figure.replaceChildren(element('figcaption', 'plan__caption', 'Choose another floor to see a plan.'));
  };

  const chooseFloor = (floor: number) => {
    if (floor < 2 || floor > FLOORS) return;
    chosen = floor;
    renderStack();
    renderPanel();
    syncTower();
  };

  // a filter with nothing left on the chosen floor moves to the nearest floor that has one
  const nearestFloor = (from: number, range: [number, number] = [2, FLOORS]) => {
    const floors = Array.from({ length: range[1] - range[0] + 1 }, (_, index) => range[0] + index).filter((floor) => floor >= 2 && available(floor).length);
    return floors.sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? from;
  };

  const setHover = (floor: number | null) => {
    if (floor === hover) return;
    hover = floor;
    renderStack();
    syncTower();
  };

  chips.addEventListener('change', (event) => {
    filter = (event.target as HTMLInputElement).value as Filter;
    chooseFloor(available(chosen).length ? chosen : nearestFloor(chosen));
  });
  stack.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.tower__floor');
    if (button && !button.disabled) chooseFloor(Number(button.dataset.floor));
  });
  const FLOOR_KEYS: Record<string, (floor: number) => number> = {
    ArrowUp: (floor) => floor + 1,
    ArrowRight: (floor) => floor + 1,
    ArrowDown: (floor) => floor - 1,
    ArrowLeft: (floor) => floor - 1,
    Home: () => FLOORS,
    End: () => 2,
  };
  stack.addEventListener('keydown', (event) => {
    const step = FLOOR_KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const floor = Math.min(Math.max(step(chosen), 2), FLOORS);
    chooseFloor(floor);
    floorButtons.get(floor)?.focus();
  });
  stack.addEventListener('pointerover', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.tower__floor');
    setHover(button && !button.disabled ? Number(button.dataset.floor) : null);
  });
  stack.addEventListener('pointerleave', () => setHover(null));
  stack.addEventListener('focusin', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.tower__floor');
    if (button) setHover(Number(button.dataset.floor));
  });
  stack.addEventListener('focusout', () => setHover(null));

  document.addEventListener('residences:collection', (event) => {
    const range = COLLECTIONS[(event as CustomEvent<string>).detail];
    if (!range) return;
    const all = chips.querySelector<HTMLInputElement>('input[value="all"]');
    if (all) all.checked = true;
    filter = 'all';
    chooseFloor(nearestFloor(range[1], range));
  });

  chooseFloor(nearestFloor(14));

  if (!complex) return;
  complex.then((handle) => {
    if (!handle) return;
    tower = handle;
    syncTower();

    // hover and tap on the tower itself, anywhere the panel is not; narrow screens keep the tower under the ink
    const wide = window.matchMedia(WIDE_QUERY);
    const overScene = (event: PointerEvent) => wide.matches && !column.contains(event.target as Node);
    section.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const floor = overScene(event) ? handle.pickFloor(event.clientX, event.clientY) : null;
      section.classList.toggle('is-over-floor', floor !== null && floor > 1);
      setHover(floor !== null && floor > 1 ? floor : null);
    });
    section.addEventListener('pointerleave', () => setHover(null));
    section.addEventListener('click', (event) => {
      if (!overScene(event)) return;
      const floor = handle.pickFloor(event.clientX, event.clientY);
      if (floor !== null) chooseFloor(floor);
    });

    const windows = { amount: 0 };
    const lightUp = () => {
      if (!animate) {
        handle.setNightWindows(1);
        return;
      }
      gsap.to(windows, { amount: 1, duration: WINDOWS_SECONDS, ease: 'none', overwrite: true, onUpdate: () => handle.setNightWindows(windows.amount) });
    };
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => handle.setResidences(true),
      onEnterBack: () => {
        handle.setResidences(true);
        lightUp();
      },
      // forward, the next section takes the scene from here; back, the flight gets its camera again
      onLeaveBack: () => {
        gsap.killTweensOf(windows);
        windows.amount = 0;
        handle.setResidences(false);
      },
    });
    // the night scene comes up out of the ink as the section arrives, then its windows come on; narrow screens keep
    // the ink, where the floor stack is the tower diagram
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'top top',
      onUpdate: ({ progress }) => handle.setReveal(1, wide.matches ? 1 - smoothstep(0.5, 1, progress) : 1),
      onRefresh: ({ progress }) => progress > 0 && handle.setReveal(1, wide.matches ? 1 - smoothstep(0.5, 1, progress) : 1),
      onLeave: lightUp,
      onLeaveBack: () => handle.setReveal(1, 0),
    });
  });
};
