import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY } from '../data/quality';
import { isRealShop } from '../data/shopGoods';
import { shopOpen, shopSeed, SHUTTERS } from '../data/shopHours';
import type { AssetPack } from './assetPack';
import { InstancePool } from './instancePool';
import type { Materials } from './materials';

/** Heights in between while it moves. */
const STEPS = 48;
const EVERY = 3, CAP = 900, BEYOND = 14;
/** Metres the player walks before the shutters nearby are looked up again. In between the list keeps its order, so nothing is sent to the graphics card: that costs phones dearly. */
const MOVE = 6;

interface Opening { x: number; z: number; sin: number; cos: number; w: number; h: number; top: number; seed: number; real: boolean; tint: number }

/** Roller shutters in front of the open shops: down at night, up when the keeper comes. Some stay closed. One draw call. */
export class Shutters {
  readonly mesh: THREE.InstancedMesh;
  private readonly pool: InstancePool;
  private readonly list: Opening[] = [];
  private readonly near: number[] = [];
  private readonly at = new THREE.Vector2(1e9, 0);
  private readonly m = new Float32Array(16);
  private readonly reach: number;
  private frame = 0;

  constructor(pack: AssetPack, materials: Materials, json: CityJson, quality: Quality) {
    this.reach = QUALITY[quality].city.lod0 + BEYOND;
    this.pool = new InstancePool(pack.geometry('PROP_Shutter'), materials.uber([]), CAP);
    this.mesh = this.pool.mesh; this.mesh.receiveShadow = true;
    for (const [name, openings] of Object.entries(SHUTTERS)) for (const r of json.instances[name] ?? []) for (const [x0, x1, z0, z1, back] of openings) {
      const yaw = degToYaw(r[2]), sin = Math.sin(yaw), cos = Math.cos(yaw), mid = (x0 + x1) / 2;
      this.list.push({ x: r[0] + mid * cos - back * sin, z: -r[1] - mid * sin - back * cos, sin, cos, w: x1 - x0, h: z1 - z0, top: z1, seed: shopSeed(r[0], r[1]), real: isRealShop(r[4]), tint: r[4] });
    }
  }

  update(x: number, z: number, minutes: number): void {
    if (this.frame++ % EVERY) return;
    if (Math.hypot(x - this.at.x, z - this.at.y) > MOVE) this.lookUp(x, z);
    this.pool.begin();
    for (const i of this.near) {
      const s = this.list[i]!, step = Math.round(shopOpen(s.seed, s.real, minutes) * STEPS);
      if (step === STEPS) continue;
      const h = s.h * (1 - step / STEPS), m = this.m;
      m[0] = s.cos * s.w; m[2] = -s.sin * s.w; m[5] = h; m[8] = s.sin; m[10] = s.cos; m[12] = s.x; m[13] = s.top; m[14] = s.z; m[15] = 1;
      this.pool.pushFixed(i * (STEPS + 1) + step, m, 0, s.tint, 1, 0, 0);
    }
    this.pool.endFixed();
  }

  private lookUp(x: number, z: number): void {
    const reach = this.reach + MOVE;
    this.at.set(x, z); this.near.length = 0;
    for (let i = 0; i < this.list.length; i++) { const s = this.list[i]!; if (Math.abs(s.x - x) < reach && Math.abs(s.z - z) < reach) this.near.push(i); }
  }
}
