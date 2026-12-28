/** Ajrak block-print tiles as SVG, set once as CSS variables: --aj-field, --aj-band, --aj-edge, --aj-ring. */
const RED = '#a32b22', DEEP = '#131c3a', INDIGO = '#22345f', BONE = '#f1e6d0', BLACK = '#0e1022';

const petals = (n: number, r: number, w: number, l: number, fill: string, turn = 0): string =>
  Array.from({ length: n }, (_, i) => `<path transform="rotate(${(360 / n) * i + turn})" d="M0 ${-r}q${w} ${-l / 2} 0 ${-l}q${-w} ${l / 2} 0 ${l}z" fill="${fill}"/>`).join('');

const dots = (n: number, r: number, size: number, fill: string, turn = 0): string =>
  Array.from({ length: n }, (_, i) => {
    const a = ((360 / n) * i + turn) * (Math.PI / 180);
    return `<circle cx="${(Math.cos(a) * r).toFixed(2)}" cy="${(Math.sin(a) * r).toFixed(2)}" r="${size}" fill="${fill}"/>`;
  }).join('');

export const rosette = (main: string, inner: string): string =>
  `<circle r="25" fill="${BLACK}"/><circle r="23.500" fill="${main}"/>${dots(24, 21, 1.1, BONE)}${petals(12, 9, 7, 9.500, BONE)}${petals(12, 10.500, 3.600, 6.500, inner)}` +
  `<circle r="9" fill="${BONE}"/><circle r="7.600" fill="${inner}"/>${petals(8, 1.500, 3.400, 5.200, BONE)}<circle r="1.800" fill="${main}"/>`;

const small = (inner: string): string =>
  `<circle r="8" fill="${BONE}"/><circle r="6.800" fill="${inner}"/>${petals(6, 1, 3, 5, BONE)}<circle r="1.300" fill="${RED}"/>`;

const svg = (w: number, height: number, body: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}">${body}</svg>`)}")`;

const at = (x: number, y: number, body: string, scale = 1): string => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;

function field(): string {
  const corners = [[0, 0], [72, 0], [0, 72], [72, 72]].map(([x, y]) => at(x!, y!, small(INDIGO))).join('');
  const sides = [[36, 0], [36, 72], [0, 36], [72, 36]].map(([x, y]) => at(x!, y!, `<path d="M0-7L4 0 0 7-4 0z" fill="${BONE}"/><path d="M0-4.200L2.300 0 0 4.200-2.300 0z" fill="${BLACK}"/>`)).join('');
  return svg(72, 72, `<rect width="72" height="72" fill="${RED}"/>${corners}${sides}${at(36, 36, rosette(INDIGO, RED))}`);
}

function band(): string {
  const lozenge = `<path d="M0-9L9 0 0 9-9 0z" fill="${BONE}"/><path d="M0-7L7 0 0 7-7 0z" fill="${INDIGO}"/>${petals(4, 0.800, 3, 4.600, BONE)}`;
  const line = (y: number): string => `<rect y="${y}" width="32" height="1.500" fill="${BONE}"/>`;
  return svg(32, 28, `<rect width="32" height="28" fill="${RED}"/><rect width="32" height="3" fill="${DEEP}"/><rect y="25" width="32" height="3" fill="${DEEP}"/>${line(3)}${line(23.500)}${at(16, 14, lozenge)}${at(0, 14, dots(6, 3.400, 1, BONE) + `<circle r="1.300" fill="${BONE}"/>`)}${at(32, 14, dots(6, 3.400, 1, BONE) + `<circle r="1.300" fill="${BONE}"/>`)}`);
}

/** Thin edge for small plates. */
function edge(): string {
  return svg(12, 6, `<rect width="12" height="6" fill="${RED}"/><path d="M6 .6L9 3 6 5.400 3 3z" fill="${BONE}"/><circle cx="0" cy="3" r=".9" fill="${BONE}"/><circle cx="12" cy="3" r=".9" fill="${BONE}"/>`);
}

export function installAjrak(root: HTMLElement): void {
  root.style.setProperty('--aj-field', field());
  root.style.setProperty('--aj-band', band());
  root.style.setProperty('--aj-edge', edge());
}
