import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY } from '../data/quality';
import { shutterOpen, SHUTTERS } from '../data/shopHours';
import type { AssetPack } from './assetPack';
import { InstancePool } from './instancePool';
import type { Materials } from './materials';

/** Heights in between while it moves. */
const STEPS = 48;
const EVERY = 3, CAP = 420, BEYOND = 14;

interface Opening { x: number; z: number; sin: number; cos: number; w: number; h: number; top: number; seed: number; tint: number }

/** Roller shutters in front of the open shops: down at night, up when the keeper comes. One draw call, and none during the day. */
export class Shutters {
  readonly mesh: THREE.InstancedMesh;
  private readonly pool: InstancePool;
  private readonly list: Opening[] = [];
  private readonly m = new Float32Array(16);
  private readonly reach: number;
  private frame = 0;

  constructor(pack: AssetPack, materials: Materials, json: CityJson, quality: Quality) {
    this.reach = QUALITY[quality].city.lod0 + BEYOND;
    this.pool = new InstancePool(pack.geometry('PROP_Shutter'), materials.uber([]), CAP);
    this.mesh = this.pool.mesh; this.mesh.receiveShadow = true;
    for (const [name, [x0, x1, z0, z1, back]] of Object.entries(SHUTTERS)) for (const r of json.instances[name] ?? []) {
      const yaw = degToYaw(r[2]), sin = Math.sin(yaw), cos = Math.cos(yaw), mid = (x0 + x1) / 2;
      this.list.push({ x: r[0] + mid * cos - back * sin, z: -r[1] - mid * sin - back * cos, sin, cos, w: x1 - x0, h: z1 - z0, top: z1, seed: this.list.length, tint: r[4] });
    }
  }

  update(x: number, z: number, minutes: number): void {
    if (this.frame++ % EVERY) return;
    this.pool.begin();
    this.list.forEach((s, i) => {
      if (Math.abs(s.x - x) > this.reach || Math.abs(s.z - z) > this.reach) return;
      const step = Math.round(shutterOpen(s.seed, minutes) * STEPS);
      if (step === STEPS) return;
      const h = s.h * (1 - step / STEPS), m = this.m;
      m[0] = s.cos * s.w; m[2] = -s.sin * s.w; m[5] = h; m[8] = s.sin; m[10] = s.cos; m[12] = s.x; m[13] = s.top; m[14] = s.z; m[15] = 1;
      this.pool.pushFixed(i * (STEPS + 1) + step, m, 0, s.tint, 1, 0, 0);
    });
    this.pool.endFixed();
  }
}
