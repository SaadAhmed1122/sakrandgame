import type * as THREE from 'three';
import type { Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';


/** Picks a tier from what the browser reveals about the device. */
export function detectQuality(gl: WebGL2RenderingContext): Quality {
  const touch = matchMedia('(pointer: coarse)').matches;
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return chooseQuality({ touch, gpu, cores: navigator.hardwareConcurrency || 4, memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? (touch ? 4 : 8) });
}

export function chooseQuality({ touch, gpu, cores, memory }: { touch: boolean; gpu: string; cores: number; memory: number }): Quality {
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'low';
  // Safari reports 2 or 4 cores on every iPhone and iPad to prevent tracking, so the count says nothing there.
  if (touch && /Apple/i.test(gpu)) return 'medium';
  if (touch) return memory < 4 || cores < 6 || /Mali-(4|T|G5[0-2])|Adreno \(TM\) [3-5]\d\d|PowerVR/i.test(gpu) ? 'low' : 'medium';
  if (/Intel|UHD|HD Graphics/i.test(gpu) || cores < 6) return 'medium';
  return 'high';
}

/** Frames longer than HITCH seconds are single stalls (loading, saving) that fewer pixels would not cure. */
const SLOW = 42, SMOOTH = 56, FLOOR = 0.7, HITCH = 0.07;
/** Share of the normal model distances, tried in this order once the resolution cannot go lower. */
const DETAIL = [1, 0.7, 0.45] as const;
/** Browsers hold every page at 30 frames a second when the battery is low. From CAPPED on, a rate that nothing improves may be such a limit; KEPT is the share of it that must survive a return to full sharpness. */
const CAPPED = 27, KEPT = 0.93;

/**
 * Keeps the game smooth: first fewer pixels, then simpler models. Comes back in reverse order after a calm spell,
 * and waits twice as long each time a step back up turns out to be too much.
 * If nothing it gave up made the game faster, the limit lies elsewhere, and the full picture comes back.
 */
export class PerformanceGuard {
  private scale = 1; private time = 0; private frames = 0; private good = 0; private level = 0; private patience = 3; private raised = false; private bad = 0; private hitches = 0;
  /** Rate the browser allows (0: no limit known), rate before a trial at full sharpness (0: no trial), and slow spells before the next trial. */
  private cap = 0; private before = 0; private settle = 0; private wait = 1; private waited = 0; private last = 0;

  constructor(private readonly renderer: Pick<THREE.WebGLRenderer, 'setPixelRatio' | 'setSize'>, private readonly quality: Quality, private readonly onDetail: (k: number) => void) { this.apply(); }

  get current(): number { return this.scale; }
  get detail(): number { return DETAIL[this.level]!; }

  sample(dt: number): void {
    if (dt > 0.25) { this.time = this.frames = 0; return; } // tab switch or loading hitch
    if (dt > HITCH && ++this.hitches % 4 !== 0) return; // a run of them is no longer a stall
    this.time += dt; this.frames++;
    if (this.time < 1.5) return;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (this.before > 0) { this.judge(fps); return; }
    if (fps > SLOW) this.cap = 0;
    if (fps < (this.cap > 0 ? this.cap * 0.85 : SLOW)) { if (++this.bad >= 2) { this.bad = 0; this.cap = 0; this.lower(fps); } return; }
    this.bad = 0;
    if (fps > SMOOTH) { if (++this.good >= this.patience) this.raise(); }
    else this.good = 0;
  }

  apply(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[this.quality].pixelCap) * this.scale);
    this.renderer.setSize(innerWidth, innerHeight);
  }

  /** Everything back at once, to see whether the rate stays the same. */
  private tryFull(fps: number): void {
    const steady = Math.abs(fps - this.last) < 1.5; this.last = fps;
    if (!steady || fps < CAPPED || ++this.waited < this.wait) return;
    this.waited = 0; this.before = fps; this.settle = 1; this.set(1, 0);
  }

  private judge(fps: number): void {
    if (this.settle-- > 0) return; // the first spell contains the change itself
    if (fps >= this.before * KEPT) this.cap = fps;
    else { this.wait = Math.min(32, this.wait * 2); this.set(FLOOR, DETAIL.length - 1); }
    this.before = 0;
  }

  private set(scale: number, level: number): void {
    this.scale = scale; this.level = level; this.raised = false; this.good = 0; this.apply(); this.onDetail(this.detail);
  }

  private lower(fps: number): void {
    if (this.raised) { this.patience = Math.min(96, this.patience * 2); this.raised = false; }
    this.good = 0;
    if (this.scale > FLOOR) { this.scale = Math.max(FLOOR, this.scale - 0.12); this.apply(); }
    else if (this.level < DETAIL.length - 1) { this.level++; this.onDetail(this.detail); }
    else this.tryFull(fps);
  }

  private raise(): void {
    this.good = 0;
    if (this.level > 0) { this.level--; this.raised = true; this.onDetail(this.detail); }
    else if (this.scale < 1) { this.scale = Math.min(1, this.scale + 0.08); this.raised = true; this.apply(); }
  }
}
