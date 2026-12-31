import { QUALITY } from '../data/quality';
import type { Quality, Weather } from '../core/contracts';
import { clamp, lerp } from '../core/contracts';

/**
 * Colours are display values (what the eye sees on screen), because fog and sky are drawn after tone mapping.
 * Light colours are linear multipliers for the lit materials.
 */
type RGB = readonly [number, number, number];
interface SkyKey { el: number; zenith: RGB; horizon: RGB; glow: RGB; sun: RGB; power: number; hemiSky: RGB; hemiGround: RGB; hemi: number }

/** Keyed by sun elevation in degrees. */
const KEYS: readonly SkyKey[] = [
  { el: -16, zenith: [0.025, 0.045, 0.125], horizon: [0.085, 0.115, 0.215], glow: [0, 0, 0], sun: [0.5, 0.66, 1], power: 0.74, hemiSky: [0.36, 0.47, 0.86], hemiGround: [0.22, 0.21, 0.29], hemi: 0.84 },
  { el: -7, zenith: [0.06, 0.1, 0.25], horizon: [0.32, 0.27, 0.36], glow: [0.42, 0.18, 0.1], sun: [0.56, 0.62, 0.95], power: 0.22, hemiSky: [0.42, 0.5, 0.9], hemiGround: [0.3, 0.24, 0.26], hemi: 0.8 },
  { el: -1.5, zenith: [0.16, 0.24, 0.45], horizon: [0.84, 0.55, 0.38], glow: [0.75, 0.32, 0.1], sun: [1, 0.42, 0.16], power: 0.25, hemiSky: [0.66, 0.6, 0.82], hemiGround: [0.5, 0.34, 0.25], hemi: 1.05 },
  { el: 4, zenith: [0.25, 0.39, 0.6], horizon: [0.93, 0.7, 0.46], glow: [0.7, 0.36, 0.1], sun: [1, 0.55, 0.23], power: 2.6, hemiSky: [0.76, 0.72, 0.84], hemiGround: [0.66, 0.46, 0.3], hemi: 1.3 },
  { el: 14, zenith: [0.33, 0.49, 0.68], horizon: [0.88, 0.79, 0.64], glow: [0.5, 0.33, 0.13], sun: [1, 0.76, 0.46], power: 3.5, hemiSky: [0.8, 0.86, 1], hemiGround: [0.74, 0.56, 0.38], hemi: 1.6 },
  { el: 34, zenith: [0.3, 0.48, 0.69], horizon: [0.76, 0.785, 0.785], glow: [0.32, 0.27, 0.16], sun: [1, 0.9, 0.72], power: 3.6, hemiSky: [0.82, 0.9, 1], hemiGround: [0.78, 0.63, 0.46], hemi: 1.8 },
  { el: 68, zenith: [0.29, 0.47, 0.69], horizon: [0.75, 0.785, 0.8], glow: [0.26, 0.23, 0.15], sun: [1, 0.95, 0.84], power: 3.6, hemiSky: [0.84, 0.92, 1], hemiGround: [0.8, 0.66, 0.5], hemi: 1.8 },
];

interface WeatherLook { tint: RGB; /* sky and fog pulled towards this */ mix: number; sun: number; hemi: number; reach: number; cloud: number; wind: number; dust: number; wet: number }
const WEATHER: Readonly<Record<Weather, WeatherLook>> = {
  clear: { tint: [0.8, 0.78, 0.7], mix: 0, sun: 1, hemi: 1, reach: 0.78, cloud: 0.3, wind: 0.3, dust: 0, wet: 0 },
  haze: { tint: [0.84, 0.76, 0.6], mix: 0.5, sun: 0.82, hemi: 1.05, reach: 0.55, cloud: 0.15, wind: 0.2, dust: 0.15, wet: 0 },
  dust: { tint: [0.74, 0.55, 0.33], mix: 0.95, sun: 0.24, hemi: 0.95, reach: 0.07, cloud: 0, wind: 1, dust: 1, wet: 0 },
  rain: { tint: [0.46, 0.57, 0.68], mix: 0.86, sun: 0.12, hemi: 1.02, reach: 0.3, cloud: 1, wind: 0.65, dust: 0, wet: 1 },
};

export interface Look {
  zenith: Float32Array; horizon: Float32Array; glow: Float32Array; sun: Float32Array; hemiSky: Float32Array; hemiGround: Float32Array;
  power: number; hemi: number; fogDensity: number; cloud: number; wind: number; dust: number; wet: number; haze: number;
}
export const makeLook = (): Look => ({
  zenith: new Float32Array(3), horizon: new Float32Array(3), glow: new Float32Array(3), sun: new Float32Array(3), hemiSky: new Float32Array(3), hemiGround: new Float32Array(3),
  power: 0, hemi: 0, fogDensity: 0, cloud: 0, wind: 0, dust: 0, wet: 0, haze: 0,
});

const KINDS: readonly Weather[] = ['clear', 'haze', 'dust', 'rain'];

/** Cross-fades between weathers and hours without allocating. */
export class Atmosphere {
  readonly look = makeLook();
  private readonly weight: Record<Weather, number> = { clear: 1, haze: 0, dust: 0, rain: 0 };
  private fresh = true;

  /** `elevation` in degrees; `night` 0..1 from the game clock. */
  update(elevation: number, weather: Weather, dt: number, quality: Quality): Look {
    const k = this.fresh ? 1 : 1 - Math.exp(-dt / 2.6);
    this.fresh = false;
    for (const w of KINDS) this.weight[w] += ((w === weather ? 1 : 0) - this.weight[w]) * k;
    this.hour(elevation);
    this.blendWeather(elevation, quality);
    return this.look;
  }

  /** The next update jumps straight to its weather (new game, loaded save). */
  snap(): void { this.fresh = true; }

  private hour(elevation: number): void {
    let i = 0;
    while (i < KEYS.length - 2 && elevation > KEYS[i + 1]!.el) i++;
    const a = KEYS[i]!, b = KEYS[i + 1]!, t = clamp((elevation - a.el) / (b.el - a.el), 0, 1), l = this.look;
    for (let c = 0; c < 3; c++) {
      l.zenith[c] = lerp(a.zenith[c]!, b.zenith[c]!, t); l.horizon[c] = lerp(a.horizon[c]!, b.horizon[c]!, t); l.glow[c] = lerp(a.glow[c]!, b.glow[c]!, t);
      l.sun[c] = lerp(a.sun[c]!, b.sun[c]!, t); l.hemiSky[c] = lerp(a.hemiSky[c]!, b.hemiSky[c]!, t); l.hemiGround[c] = lerp(a.hemiGround[c]!, b.hemiGround[c]!, t);
    }
    l.power = lerp(a.power, b.power, t);
    l.hemi = lerp(a.hemi, b.hemi, t);
  }

  private blendWeather(elevation: number, quality: Quality): void {
    const l = this.look, w = this.weight;
    let sun = 0, hemi = 0, reachInv = 0, mix = 0, r = 0, g = 0, b = 0;
    l.cloud = l.wind = l.dust = l.wet = 0;
    for (const kind of KINDS) {
      const s = WEATHER[kind], v = w[kind];
      sun += s.sun * v; hemi += s.hemi * v; reachInv += v / s.reach; mix += s.mix * v;
      r += s.tint[0] * s.mix * v; g += s.tint[1] * s.mix * v; b += s.tint[2] * s.mix * v;
      l.cloud += s.cloud * v; l.wind += s.wind * v; l.dust += s.dust * v; l.wet += s.wet * v;
    }
    // Rain clouds over a town at dusk still glow: without this the wet evening was darker than the night.
    const dusk = l.wet * clamp((elevation + 15) / 9, 0, 1) * clamp((14 - elevation) / 12, 0, 1);
    const m = Math.max(mix, 1e-4), light = clamp((elevation + 12) / 21, 0.13, 1) + 0.16 * dusk;
    r = (r / m) * light; g = (g / m) * light; b = (b / m) * (light * 0.9 + 0.1);
    l.haze = mix;
    l.horizon[0] = lerp(l.horizon[0]!, r, mix); l.horizon[1] = lerp(l.horizon[1]!, g, mix); l.horizon[2] = lerp(l.horizon[2]!, b, mix);
    const top = mix * mix;
    l.zenith[0] = lerp(l.zenith[0]!, r * 0.86, top); l.zenith[1] = lerp(l.zenith[1]!, g * 0.88, top); l.zenith[2] = lerp(l.zenith[2]!, b * 0.94, top);
    if (l.dust > 0) { l.hemiSky[1]! *= 1 - 0.24 * l.dust; l.hemiSky[2]! *= 1 - 0.45 * l.dust; l.sun[2]! *= 1 - 0.4 * l.dust; }
    l.power *= sun;
    l.hemi *= hemi * (1 + 0.6 * dusk);
    // exp2 fog: exp(-(d * distance)^2) = 0.05 at the reach.
    // Distant roofs sink into the dark at night instead of standing pale against it.
    l.fogDensity = (1.73 / QUALITY[quality].fogReach) * reachInv * (1 + 0.9 * clamp(-elevation / 8, 0, 1));
  }
}

/** Where the sun and the moon stand. Town latitude, simplified to a fixed 06:06 to 18:42 day. */
export function sunAt(minutes: number, sun: { x: number; y: number; z: number }, moon: { x: number; y: number; z: number }): number {
  const RISE = 366, SET = 1122, DAY = SET - RISE, NIGHT = 1440 - DAY;
  const day = minutes >= RISE && minutes <= SET;
  const after = day ? 0 : minutes > SET ? minutes - SET : minutes + 1440 - SET;
  const phase = day ? ((minutes - RISE) / DAY) * Math.PI : Math.PI + (after / NIGHT) * Math.PI;
  const elevation = Math.sin(phase) * (day ? 68 : 46);
  arc(phase, elevation, sun);
  const moonPhase = day ? 0 : (after / NIGHT) * Math.PI;
  arc(moonPhase, Math.max(8, Math.sin(moonPhase) * 58), moon);
  return elevation;
}

function arc(phase: number, elevation: number, out: { x: number; y: number; z: number }): void {
  const el = (elevation * Math.PI) / 180, c = Math.cos(el);
  // East at rising, south (positive z) at the middle, west at setting.
  out.x = Math.cos(phase) * c; out.y = Math.sin(el); out.z = Math.abs(Math.sin(phase)) * c;
  const n = Math.hypot(out.x, out.y, out.z) || 1;
  out.x /= n; out.y /= n; out.z /= n;
}
