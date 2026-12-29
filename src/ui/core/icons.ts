import { BATTLE_PATHS } from './battleIcons';

/** Drawn for this game: 24 px grid, 2 px round stroke. `f:` marks a filled path. */
const PATHS = {
  ...BATTLE_PATHS,
  map: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', 'M9 4v14', 'M15 6v14'],
  phone: ['M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500z', 'M10.500 18.500h3'],
  pause: ['M8 5v14', 'M16 5v14'],
  camera: ['M3 8h4l2-3h6l2 3h4v11H3z', 'M12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z'],
  view: ['M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z', 'M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  jump: ['M6 11l6-6 6 6', 'M12 5v10', 'M5 20h14'],
  sprint: ['M4 6l6 6-6 6', 'M12 6l6 6-6 6'],
  crouch: ['M6 9l6 6 6-6', 'M5 20h14'],
  hand: ['M8 12V5.500a1.500 1.500 0 0 1 3 0V11', 'M11 10.500V4a1.500 1.500 0 0 1 3 0v6.500', 'M14 11V5.500a1.500 1.500 0 0 1 3 0V14c0 4-2 7-6 7-3 0-4.500-1.500-6-4l-2-3.500c-.6-1.200 1-2.500 2-1.300L8 14.500'],
  door: ['M6 21V4l10-1.500v19z', 'M16 5h3v14h-3', 'M12.500 11.500v2'],
  horn: ['M4 10v4h3l8 4.500v-13L7 10z', 'M18.500 9a4 4 0 0 1 0 6'],
  lights: ['M10 6c-4 0-6 3-6 6s2 6 6 6z', 'M14 7l6-1', 'M14 12h6', 'M14 17l6 1'],
  handbrake: ['M12 17.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11z', 'M4.500 5a10 10 0 0 0 0 14', 'M19.500 5a10 10 0 0 1 0 14', 'M12 9.500v3', 'M12 14.700v.1'],
  up: ['M12 20V4', 'M5 11l7-7 7 7'], down: ['M12 4v16', 'M5 13l7 7 7-7'],
  left: ['M20 12H4', 'M11 5l-7 7 7 7'], right: ['M4 12h16', 'M13 5l7 7-7 7'],
  turnLeft: ['M18 21v-8a3 3 0 0 0-3-3H5', 'M10 4.500L4.500 10l5.500 5.500'], turnRight: ['M6 21v-8a3 3 0 0 1 3-3h10', 'M14 4.500l5.500 5.500-5.500 5.500'],
  turnBack: ['M18 21V9.500a5 5 0 0 0-10 0V17', 'M3.500 13L8 17.500l4.500-4.500'], route: ['M12 2.500l9.500 9.500-9.500 9.500L2.500 12z', 'M9 15v-3.500h6', 'M13 9l2.500 2.500L13 14'], next: ['f:M5 5v14l9-7z', 'M18 5v14'],
  chevron: ['M9 5l7 7-7 7'], close: ['M6 6l12 12', 'M18 6L6 18'], check: ['M4.500 12.500l5 5 10-11'],
  plus: ['M12 5v14', 'M5 12h14'], minus: ['M5 12h14'],
  lock: ['M6 11h12v9.500H6z', 'M8.500 11V7.500a3.500 3.500 0 0 1 7 0V11'],
  centre: ['M12 18.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z', 'M12 2v5', 'M12 17v5', 'M2 12h5', 'M17 12h5'],
  fullscreen: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  fuel: ['M5 21V4h9v17', 'M3.500 21h12', 'M8 8h3', 'M14 11h2.500v6a1.700 1.700 0 0 0 3.400 0V9L17 6'],
  wrench: ['M14.500 9.500L5 19l-1.500-1.500L13 8a5 5 0 0 1 6-5.500l-3 3 .5 2.500 2.500.5 3-3a5 5 0 0 1-7.500 4z'],
  radio: ['M3.500 9h17v11h-17z', 'M7 9l10-5', 'M8.500 17a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', 'M14.500 13h3', 'M14.500 16.500h3'],
  play: ['f:M7 4.500v15l13-7.500z'],
  gear: ['M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', 'M12 2.500v3', 'M12 18.500v3', 'M2.500 12h3', 'M18.500 12h3', 'M5.300 5.300l2.100 2.100', 'M16.600 16.600l2.100 2.100', 'M5.300 18.700l2.100-2.100', 'M16.600 7.400l2.100-2.100'],
  save: ['M4 4h12l4 4v12H4z', 'M8 4v5h7V4', 'M7.500 20v-7h9v7'],
  folder: ['M3 19V5.500h6l2 2.500h10v11z'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5.500', 'M12 7.700v.1'],
  sun: ['M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9z', 'M12 2v2.500', 'M12 19.500V22', 'M2 12h2.500', 'M19.500 12H22', 'M5 5l1.700 1.700', 'M17.300 17.300L19 19', 'M5 19l1.700-1.700', 'M17.300 6.700L19 5'],
  moon: ['M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z'],
  haze: ['M12 10.500a3.500 3.500 0 1 0-3.400-4.300', 'M3 14h18', 'M5 17.500h14', 'M8 21h8'],
  dust: ['M3 9h11.500a2.750 2.750 0 1 0-2.700-3.300', 'M3 13h15.500a2.750 2.750 0 1 1-2.700 3.300', 'M3 17h8.500a2 2 0 1 1-2 2.400'],
  rain: ['M7 14.500a4.500 4.500 0 1 1 1.200-8.800 5 5 0 0 1 9.300 2A3.500 3.500 0 0 1 17 14.500z', 'M8.500 17.500l-1 3', 'M12.500 17.500l-1 3', 'M16.500 17.500l-1 3'],
  person: ['M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c.5-4.500 3.500-7 8-7s7.500 2.500 8 7'],
  bank: ['M3 9.500L12 4l9 5.500z', 'M5.500 10v7', 'M10 10v7', 'M14 10v7', 'M18.500 10v7', 'M3 20h18'],
  stats: ['M5 20v-7', 'M12 20V5', 'M19 20v-11'],
  flag: ['M6 21.500V3', 'M6 4c5-2.500 7 2.500 12.500 0v9c-5.500 2.500-7.500-2.500-12.500 0'],
  dome: ['M4 20.500v-7a8 8 0 0 1 16 0v7z', 'M12 5.500V2.500', 'M9.500 20.500V16a2.500 2.500 0 0 1 5 0v4.500'],
  shop: ['M4 10.500V20h16v-9.500', 'M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z', 'M9.500 20v-5.500h5V20'],
  service: ['M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  factory: ['M3 20.500V10l6 3.500V10l6 3.500V4h4v16.500z', 'M7 17h2', 'M12 17h2'],
  home: ['M3.500 11.500L12 4l8.500 7.500', 'M6 10v10h12V10', 'M10 20v-5h4v5'],
  star: ['f:M12 2.300l2.900 6.300 6.800.8-5 4.700 1.300 6.800-6-3.400-6 3.400 1.300-6.800-5-4.700 6.800-.8z'],
  steer: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', 'M3.200 11l6.300.3', 'M20.800 11l-6.300.3', 'M12 14.500V21'],
  rotate: ['M4 9.500a8.500 8.500 0 0 1 15-1.500', 'M19.500 3.500V8.500h-5', 'M20 14.500a8.500 8.500 0 0 1-15 1.500', 'M4.500 20.500v-5h5'],
  pin: ['M12 21.500S5 15 5 9.500a7 7 0 0 1 14 0c0 5.500-7 12-7 12z', 'M12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  warning: ['M12 3.500L22 20.500H2z', 'M12 10v4.500', 'M12 17.300v.1'],
} as const satisfies Record<string, readonly string[]>;
export type IconName = keyof typeof PATHS;

const NS = 'http://www.w3.org/2000/svg';

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `ico ico-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  for (const raw of PATHS[name]) {
    const path = document.createElementNS(NS, 'path');
    const filled = raw.startsWith('f:');
    path.setAttribute('d', filled ? raw.slice(2) : raw);
    if (filled) path.setAttribute('class', 'fill');
    svg.append(path);
  }
  return svg;
}

const cache = new Map<IconName, { path: Path2D; filled: boolean }[]>();

/** The same icon on a canvas, centred on (x, y). */
export function drawIcon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, size: number, color: string): void {
  let parts = cache.get(name);
  if (!parts) cache.set(name, (parts = PATHS[name].map((d) => ({ path: new Path2D(d.replace('f:', '')), filled: d.startsWith('f:') }))));
  const s = size / 24;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const p of parts) if (p.filled) ctx.fill(p.path); else ctx.stroke(p.path);
  ctx.restore();
}
