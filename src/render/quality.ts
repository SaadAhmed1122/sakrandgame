import type * as THREE from 'three';
import type { Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';


/** Picks a tier from what the browser reveals about the device. */
export function detectQuality(gl: WebGL2RenderingContext): Quality {
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? (touch ? 4 : 8);
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'low';
  if (touch) return memory < 4 || cores < 6 || /Mali-(4|T|G5[0-2])|Adreno \(TM\) [3-5]\d\d|PowerVR/i.test(gpu) ? 'low' : 'medium';
  if (/Intel|UHD|HD Graphics/i.test(gpu) || cores < 6) return 'medium';
  return 'high';
}

const SLOW = 42, SMOOTH = 57, FLOOR = 0.55;
/** Share of the normal model distances, tried in this order once the resolution cannot go lower. */
const DETAIL = [1, 0.7, 0.45] as const;

/**
 * Keeps the game smooth: first fewer pixels, then simpler models. Comes back in reverse order after a calm spell,
 * and waits twice as long each time a step back up turns out to be too much.
 */
export class PerformanceGuard {
  private scale = 1; private time = 0; private frames = 0; private good = 0; private level = 0; private patience = 6; private raised = false;

  constructor(private readonly renderer: Pick<THREE.WebGLRenderer, 'setPixelRatio' | 'setSize'>, private readonly quality: Quality, private readonly onDetail: (k: number) => void) { this.apply(); }

  get current(): number { return this.scale; }
  get detail(): number { return DETAIL[this.level]!; }

  sample(dt: number): void {
    if (dt > 0.25) { this.time = this.frames = 0; return; } // tab switch or loading hitch
    this.time += dt; this.frames++;
    if (this.time < 1.5) return;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (fps < SLOW) this.lower();
    else if (fps > SMOOTH) { if (++this.good >= this.patience) this.raise(); }
    else this.good = 0;
  }

  apply(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[this.quality].pixelCap) * this.scale);
    this.renderer.setSize(innerWidth, innerHeight);
  }

  private lower(): void {
    if (this.raised) { this.patience = Math.min(96, this.patience * 2); this.raised = false; }
    this.good = 0;
    if (this.scale > FLOOR) { this.scale = Math.max(FLOOR, this.scale - 0.12); this.apply(); }
    else if (this.level < DETAIL.length - 1) { this.level++; this.onDetail(this.detail); }
  }

  private raise(): void {
    this.good = 0;
    if (this.level > 0) { this.level--; this.raised = true; this.onDetail(this.detail); }
    else if (this.scale < 1) { this.scale = Math.min(1, this.scale + 0.08); this.raised = true; this.apply(); }
  }
}
