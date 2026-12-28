/** The painted panel behind the title: Sakrand at dusk in flat enamel colours, the way a truck painter would lay it out. */
const C = { sky: ['#1a2750', '#33406f', '#7b3b52', '#bf4a34', '#e08434', '#f0b354'], ink: '#10142b', indigo: '#1b2a52', bone: '#f1e6d0', madder: '#a32b22', gold: '#eba63a', leaf: '#1d6b57', leafDark: '#12473f', teal: '#2f9aa0', dust: '#c98a4b', brick: '#7f3a2c' };

const g = (x: number, y: number, body: string, s = 1): string => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const rect = (x: number, y: number, w: number, hh: number, fill: string, extra = ''): string => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${fill}" ${extra}/>`;
const range = (n: number, fn: (i: number) => string): string => Array.from({ length: n }, (_, i) => fn(i)).join('');

function sky(): string {
  const waves = C.sky.map((c, i) => {
    const y = i * 92 - 20;
    return `<path d="M0 ${y}C240 ${y - 26} 420 ${y + 26} 700 ${y}S1200 ${y + 22} 1600 ${y - 8}V900H0z" fill="${c}"/>`;
  }).join('');
  const stars = range(26, (i) => `<circle cx="${(i * 367) % 1600}" cy="${10 + ((i * 53) % 120)}" r="${1.4 + (i % 3) * 0.6}" fill="${C.bone}"/>`);
  return waves + stars + `<circle cx="1065" cy="452" r="118" fill="#f6cf7c"/><circle cx="1065" cy="452" r="96" fill="#fbe3a6"/>`;
}

function minaret(x: number, tall: number): string {
  return g(x, 0, rect(-7, -tall, 14, tall, C.bone) + rect(-10, -tall * 0.66, 20, 6, C.teal) + rect(-10, -tall, 20, 6, C.teal) + `<path d="M-9 ${-tall}q0-17 9-22q9 5 9 22z" fill="${C.teal}"/><path d="M0 ${-tall - 20}v-14" stroke="${C.gold}" stroke-width="3"/>`);
}

function ribbedDome(r: number): string {
  const ribs = [-0.62, -0.32, 0, 0.32, 0.62].map((k) => `<path d="M${k * r} 0Q${k * r * 1.1} ${-r * 0.75} 0 ${-r * 1.02}" stroke="${C.teal}" stroke-width="4" fill="none"/>`).join('');
  return `<path d="M${-r} 0Q${-r * 1.04} ${-r * 0.9} 0 ${-r * 1.04}Q${r * 1.04} ${-r * 0.9} ${r} 0z" fill="${C.bone}"/>${ribs}<path d="M0 ${-r}v${-r * 0.42}" stroke="${C.gold}" stroke-width="5"/><circle cy="${-r * 1.18}" r="${r * 0.08}" fill="${C.gold}"/>`;
}

function dargah(): string {
  const arches = range(7, (i) => g(-216 + i * 72, 0, `<path d="M-22 0v-54q0-22 22-36q22 14 22 36v54z" fill="${C.bone}"/><path d="M-15 0v-50q0-17 15-28q15 11 15 28v50z" fill="${i === 3 ? C.ink : C.indigo}"/>`));
  const drum = rect(-92, -190, 184, 70, C.bone) + range(5, (i) => g(-68 + i * 34, -124, `<path d="M-12 0v-32q0-13 12-21q12 8 12 21v32z" fill="${i % 2 ? C.madder : C.teal}"/>`)) + rect(-100, -198, 200, 10, C.madder);
  return minaret(-292, 214) + minaret(292, 214) + rect(-262, -128, 524, 128, C.brick) + rect(-262, -136, 524, 12, C.teal) + arches
    + g(-196, -136, ribbedDome(48)) + g(196, -136, ribbedDome(48)) + drum + g(0, -198, ribbedDome(86));
}

const tower = (): string => `<path d="M-32 0L-22-236h44L32 0z" fill="${C.madder}"/><path d="M-22-236h44l4 26h-52z" fill="${C.gold}"/><circle cy="-176" r="17" fill="${C.bone}"/><circle cy="-176" r="11" fill="${C.indigo}"/>${range(5, (i) => rect(-24 - i * 1.5, -132 + i * 26, 48 + i * 3, 4, '#c94a35'))}<path d="M0-236v-34" stroke="${C.ink}" stroke-width="5"/>`;

const chimney = (x: number, tall: number): string => g(x, 0, range(6, (i) => `<path d="M${-12 + i} ${(-tall / 6) * i}h${24 - i * 2}l-1 ${-tall / 6}h${-(22 - i * 2)}z" fill="${i % 2 ? C.bone : C.madder}"/>`));

const palm = (s: number): string => g(0, 0, `<path d="M-5 0q-3-90 8-170l8 1q-9 80-4 169z" fill="${C.ink}"/>` + [-160, -125, -90, -55, -20, 15, 170].map((a) => `<path transform="translate(8 -170) rotate(${a})" d="M0 0q44-20 84 12q-46-2-84-2z" fill="${C.leafDark}"/>`).join(''), s);

function cane(): string {
  return range(64, (i) => {
    const x = i * 26 - 10, tall = 62 + ((i * 37) % 34);
    return `<path d="M${x} 760q${-10 - (i % 5)} ${-tall * 0.7} ${-26 + ((i * 7) % 20)} ${-tall}q18 ${tall * 0.3} 30 ${tall}q4 ${-tall * 0.8} 26 ${-tall * 0.9}q-10 ${tall * 0.4} -14 ${tall}z" fill="${i % 3 ? C.leaf : C.leafDark}"/>`;
  });
}

function wheel(x: number): string {
  return g(x, 0, `<circle r="38" fill="${C.ink}"/><circle r="22" fill="${C.gold}"/>${range(8, (i) => `<path transform="rotate(${i * 45})" d="M0-4L5-16 0-21-5-16z" fill="${C.madder}"/>`)}<circle r="6" fill="${C.bone}"/>`);
}

const flower = (x: number, y: number, s: number, c: string): string => g(x, y, range(8, (i) => `<ellipse transform="rotate(${i * 45})" cy="-9" rx="5" ry="9" fill="${c}"/>`) + `<circle r="5" fill="${C.gold}"/>`, s);

function truckBody(): string {
  const panels = range(5, (i) => g(44 + i * 82, 0, rect(-36, -168, 72, 118, i % 2 ? C.leaf : C.madder) + rect(-31, -163, 62, 108, 'none', `stroke="${C.gold}" stroke-width="3"`) + `<path d="M0-152L24-109 0-66-24-109z" fill="${i % 2 ? C.madder : C.indigo}"/>` + flower(0, -109, 1, i % 2 ? C.bone : '#e2705a')));
  const chain = range(41, (i) => `<path d="M${10 + i * 10} -22v14" stroke="${C.gold}" stroke-width="2.500"/><circle cx="${10 + i * 10}" cy="-5" r="3" fill="${C.bone}"/>`);
  return rect(0, -180, 420, 158, C.gold) + panels + rect(0, -48, 420, 26, C.indigo) + range(10, (i) => flower(24 + i * 41, -35, 0.62, i % 2 ? C.bone : '#e2705a')) + chain;
}

function truckCab(): string {
  const crown = `<path d="M-150-216Q-172-306-140-330Q-60-352 30-306L40-216z" fill="${C.madder}"/><path d="M-138-226Q-154-296-130-316Q-60-332 18-296L26-226z" fill="${C.indigo}"/>` + flower(-60, -272, 2, C.bone) + flower(-112, -268, 1.100, '#e2705a') + flower(-6, -264, 1.100, '#e2705a');
  const windows = `<path d="M-126-190h64v76h-70z" fill="#9fd0d4"/><path d="M-50-190h70v76h-70z" fill="#9fd0d4"/><path d="M-116-190l-10 76h20l10-76z" fill="${C.bone}" opacity=".6"/>`;
  return g(592, 0, `<path d="M-150 -8V-120l14-96H40V-8z" fill="${C.gold}"/>` + crown + windows + rect(-150, -106, 190, 16, C.madder) + rect(-146, -84, 182, 50, C.leaf) + range(4, (i) => flower(-122 + i * 45, -59, 0.900, i % 2 ? C.bone : '#e2705a')) + rect(-166, -34, 214, 20, C.ink) + `<circle cx="-140" cy="-58" r="0"/><circle cx="36" cy="-60" r="13" fill="#fff3c4"/>`, 1);
}

const truck = (): string => g(0, 0, truckBody() + truckCab() + rect(0, -24, 630, 14, C.ink) + g(0, 4, wheel(80) + wheel(168) + wheel(560)));

export function menuScene(): string {
  return `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${sky()}`
    + g(620, 640, chimney(0, 250) + chimney(52, 210) + rect(-60, -76, 180, 76, C.indigo) + rect(80, -112, 60, 112, C.ink))
    + g(1460, 640, tower()) + `<path d="M0 640h1600v140H0z" fill="${C.dust}"/>` + g(1090, 646, dargah())
    + g(700, 690, palm(1.200)) + g(1545, 700, palm(1.400)) + cane()
    + rect(0, 748, 1600, 152, '#2a2b3f') + rect(0, 748, 1600, 8, C.bone) + range(11, (i) => rect(i * 160 - 30, 872, 90, 8, C.gold)) + g(850, 832, truck()) + '</svg>';
}
