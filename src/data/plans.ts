/**
 * @file: plans.ts
 * @description: Synthetic line-drawn floor plans, one per home type, in metres: outer walls, partitions, fittings, outdoor space and labelled rooms
 * @dependencies: none
 * @created: 2026-12-13
 */
export type HomeType = 'studio' | '1br' | '2br' | '3br' | 'penthouse';

export interface Plan {
  width: number;
  height: number;
  /** heavy lines: the outer wall, drawn first */
  outer: string[];
  /** partitions */
  walls: string[];
  /** light lines: kitchen runs, baths, wardrobes */
  fittings: string[];
  /** dashed: loggia, garden or terrace */
  outdoor: string[];
  rooms: { name: string; area: number; x: number; y: number }[];
}

export const PLANS: Record<HomeType, Plan> = {
  studio: {
    width: 8,
    height: 6,
    outer: ['M0 0H8V4.6H0Z'],
    walls: ['M0 2.4H2.2V3.4', 'M2.2 4.2V4.6'],
    fittings: ['M0.2 0.2H1.9V1.4H0.2Z', 'M2.6 4.4H5', 'M2.6 4.4V3.8', 'M6.2 0.4H7.6V2.4H6.2Z'],
    outdoor: ['M2.4 4.6V5.8H7.6V4.6'],
    rooms: [
      { name: 'Living', area: 24.1, x: 4.4, y: 2 },
      { name: 'Bath', area: 4.6, x: 1.1, y: 3.6 },
      { name: 'Loggia', area: 4.4, x: 5, y: 5.3 },
    ],
  },
  '1br': {
    width: 9,
    height: 7.4,
    outer: ['M0 0H9V6H0Z'],
    walls: ['M5.4 0V2.6', 'M5.4 3.4V6', 'M5.4 3.6H7', 'M7.8 3.6H9', 'M7.2 3.6V6'],
    fittings: ['M0.3 5.7H3.4', 'M0.3 5.7V5', 'M6 0.4H8.6V2.2H6Z', 'M7.4 4H8.8V5.6H7.4Z'],
    outdoor: ['M0.6 6V7.2H5V6'],
    rooms: [
      { name: 'Living · kitchen', area: 28.6, x: 2.7, y: 2.8 },
      { name: 'Bedroom', area: 13.0, x: 7.2, y: 2.8 },
      { name: 'Bath', area: 4.3, x: 8.1, y: 4.8 },
      { name: 'Hall', area: 4.1, x: 6.3, y: 4.8 },
      { name: 'Loggia', area: 5.3, x: 2.8, y: 6.7 },
    ],
  },
  '2br': {
    width: 11,
    height: 9,
    outer: ['M0 0H11V7.6H0Z'],
    walls: ['M0 3.8H2.6', 'M3.4 3.8H3.8V0', 'M7.2 0V3.8H7.6', 'M8.4 3.8H11', 'M3.8 3.8V5', 'M3.8 5.8V7.6', 'M3.8 5.4H5.6', 'M5.6 5.4V7.6', 'M7.2 3.8V4.6'],
    fittings: ['M0.3 0.3H3.5V1.8H0.3Z', 'M7.5 0.3H10.7V1.8H7.5Z', 'M3.95 6.7H5.45V7.45H3.95Z', 'M6 7.3H10.6', 'M6 7.3V6.7'],
    outdoor: ['M6 7.6V8.8H10.6V7.6'],
    rooms: [
      { name: 'Bedroom', area: 14.4, x: 1.9, y: 2.6 },
      { name: 'Bedroom', area: 13.7, x: 9.1, y: 2.6 },
      { name: 'Living · kitchen', area: 31.2, x: 8.2, y: 5.4 },
      { name: 'Bath', area: 4.5, x: 4.7, y: 5.95 },
      { name: 'Hall', area: 7.9, x: 1.9, y: 5.7 },
      { name: 'Loggia', area: 5.5, x: 8.3, y: 8.05 },
    ],
  },
  '3br': {
    width: 13,
    height: 10.4,
    outer: ['M0 0H13V8.6H0Z'],
    walls: ['M4 0V3.2', 'M4 4V4.6H0', 'M8.6 0V3.2', 'M8.6 4V4.6H13', 'M4 4.6H5.2', 'M6 4.6H8.6', 'M0 6.4H3', 'M3.8 6.4H4.4V8.6', 'M4.4 7H6.2V8.6'],
    fittings: ['M0.3 0.3H3.7V1.8H0.3Z', 'M4.4 0.3H8.2V1.8H4.4Z', 'M9 0.3H12.7V1.8H9Z', 'M4.55 7.95H6.05V8.45H4.55Z', 'M7 8.3H12.6', 'M7 8.3V7.7'],
    outdoor: ['M6.4 8.6V10.2H12.6V8.6'],
    rooms: [
      { name: 'Bedroom', area: 18.4, x: 2, y: 2.7 },
      { name: 'Bedroom', area: 15.2, x: 6.3, y: 2.7 },
      { name: 'Bedroom', area: 16.6, x: 10.8, y: 2.7 },
      { name: 'Living · kitchen', area: 38.5, x: 9.4, y: 6.4 },
      { name: 'Bath', area: 5.0, x: 5.3, y: 7.4 },
      { name: 'Bath', area: 7.2, x: 2, y: 7.6 },
      { name: 'Terrace', area: 9.9, x: 9.5, y: 9.3 },
    ],
  },
  penthouse: {
    width: 17,
    height: 16,
    outer: ['M0 0H17V11H0Z'],
    walls: ['M5 0V4', 'M5 4.8V5.4H0', 'M11.6 0V4', 'M11.6 4.8V5.4H17', 'M5 5.4H6.4', 'M7.2 5.4H11.6', 'M0 8H3.6', 'M4.4 8H5.4V11', 'M5.4 8.8H7.4V11', 'M13.4 5.4V7.2', 'M13.4 8V11'],
    fittings: ['M0.3 0.3H4.7V2H0.3Z', 'M5.4 0.3H11.2V2H5.4Z', 'M12 0.3H16.7V2H12Z', 'M5.55 10.2H7.25V10.85H5.55Z', 'M13.6 5.6H16.8V7.4H13.6Z', 'M8 10.7H13', 'M8 10.7V10.1'],
    outdoor: ['M1 11V15.6H16V11'],
    rooms: [
      { name: 'Bedroom', area: 24.5, x: 2.5, y: 3.1 },
      { name: 'Bedroom', area: 30.2, x: 8.3, y: 3.1 },
      { name: 'Bedroom', area: 25.8, x: 14.3, y: 3.1 },
      { name: 'Living · dining', area: 58.4, x: 9.4, y: 7.4 },
      { name: 'Study', area: 17.6, x: 15.2, y: 9.3 },
      { name: 'Bath', area: 7.4, x: 6.4, y: 9.35 },
      { name: 'Hall', area: 14.8, x: 2.6, y: 9.6 },
      { name: 'Terrace', area: 40.0, x: 8.5, y: 13.4 },
    ],
  },
};
