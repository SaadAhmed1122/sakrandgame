/** Draws short sounds sample by sample, once. Playing one then needs a single source node instead of a dozen. */

export type Wave = 'sine' | 'saw' | 'square' | 'noise';
export interface Layer {
  wave: Wave;
  /** Hz of the tone, or of the filter over the noise. */ f: number; /** Glides there. */ to?: number;
  /** Filter over the noise, low-pass unless said. */ pass?: 'low' | 'band' | 'high'; q?: number;
  at?: number; len: number; attack?: number; vol: number;
}
export interface Recipe {
  layers: readonly Layer[];
  /** Walls that answer: seconds later, how loud. */ echoes?: readonly (readonly [number, number])[];
  /** Pushes everything together, for things that bang. */ drive?: number;
  /** Highest sample. */ peak: number;
}

export const RATE = 32000;

function dice(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x80000000 - 1; };
}

const secondsOf = (r: Recipe): number => Math.max(...r.layers.map((l) => (l.at ?? 0) + l.len)) + Math.max(0, ...(r.echoes ?? []).map((e) => e[0]));

function waveAt(wave: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  return wave === 'sine' ? Math.sin(p * Math.PI * 2) : wave === 'saw' ? p * 2 - 1 : p < 0.5 ? 1 : -1;
}

/** State variable filter, whose frequency may move without clicks. */
function filtered(l: Layer, random: () => number): (f: number) => number {
  let a = 0, b = 0, g = 0, last = 0;
  const k = 1 / (l.q ?? 0.7);
  return (f) => {
    if (f !== last) { g = Math.tan(Math.PI * Math.min(0.45, f / RATE)); last = f; }
    const x = random(), band = (g * (x - b) + a) / (1 + g * (g + k)), low = b + g * band;
    a = 2 * band - a; b = 2 * low - b;
    return l.pass === 'band' ? band * k : l.pass === 'high' ? x - k * band - low : low;
  };
}

function addLayer(d: Float32Array, l: Layer, random: () => number): void {
  const from = Math.round((l.at ?? 0) * RATE), n = Math.min(d.length - from, Math.round(l.len * RATE)), attack = Math.max(1, (l.attack ?? 0.0008) * RATE);
  const glide = Math.log((l.to ?? l.f) / l.f), noise = l.wave === 'noise' ? filtered(l, random) : null;
  let phase = 0, f = l.f;
  for (let i = 0; i < n; i++) {
    if (i % 16 === 0) f = l.f * Math.exp(glide * (i / n));
    const p = Math.max(0, (i - attack) / (n - attack)), envelope = i < attack ? i / attack : Math.exp(-4.5 * p) * (1 - p);
    phase += f / RATE;
    d[from + i]! += (noise ? noise(f) : waveAt(l.wave, phase)) * envelope * l.vol;
  }
}

/** Each echo is duller than what it answers. */
function addEchoes(d: Float32Array, dry: Float32Array, echoes: NonNullable<Recipe['echoes']>): void {
  for (const [seconds, vol] of echoes) {
    const from = Math.round(seconds * RATE);
    let soft = 0;
    for (let i = 0; i + from < d.length; i++) { soft += (dry[i]! - soft) * 0.2; d[i + from]! += soft * vol; }
  }
}

export function draw(r: Recipe, seed: number): Float32Array<ArrayBuffer> {
  const d = new Float32Array(Math.ceil(secondsOf(r) * RATE) + 8), random = dice(seed);
  for (const l of r.layers) addLayer(d, l, random);
  if (r.drive) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i]! * r.drive);
  if (r.echoes) addEchoes(d, d.slice(), r.echoes);
  let top = 0;
  for (const v of d) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < d.length; i++) d[i]! *= r.peak / top;
  return d;
}

/** Whole numbers of Hz fit a loop of one second without a seam. */
export function drawHum(partials: readonly (readonly [number, number])[], beat: number, depth: number, peak: number): Float32Array<ArrayBuffer> {
  const d = new Float32Array(RATE);
  let top = 0;
  for (let i = 0; i < RATE; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [f, vol] of partials) v += Math.sin(t * f * Math.PI * 2 + f) * vol;
    d[i] = v * (1 - depth + depth * Math.sin(t * beat * Math.PI * 2) ** 2);
    top = Math.max(top, Math.abs(d[i]!));
  }
  for (let i = 0; i < RATE; i++) d[i]! *= peak / top;
  return d;
}
