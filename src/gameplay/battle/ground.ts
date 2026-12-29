import type { CityJson } from '../../core/contracts';
import { degToYaw } from '../../core/contracts';

/** Yards in the space of the asset: half width, front and back in metres, measured from its walls. A test compares them with the models. */
export const YARDS: Readonly<Record<string, readonly [half: number, front: number, back: number]>> = {
  LANDMARK_DargahPirZakri: [32, 0, 56], LANDMARK_Mosque: [14, 0, 25.5], LANDMARK_GreenMosque: [15, 0, 28],
};
/** Steps and the place for shoes in front of the gate belong to it. */
const APRON = 4;

interface Yard { x: number; z: number; cos: number; sin: number; hw: number; hd: number }

/** Courtyards of the shrine and of every mosque. Nobody fights there. */
export class ClosedGround {
  private readonly yards: Yard[] = [];

  constructor(json: CityJson) {
    for (const [asset, [half, front, back]] of Object.entries(YARDS)) {
      for (const [x, y, rot, scale] of json.instances[asset] ?? []) {
        const yaw = degToYaw(rot), cos = Math.cos(yaw), sin = Math.sin(yaw), near = (front - APRON) * scale, far = back * scale, mid = -(near + far) / 2;
        this.yards.push({ x: x + mid * sin, z: -y + mid * cos, cos, sin, hw: half * scale, hd: (far - near) / 2 });
      }
    }
  }

  get count(): number { return this.yards.length; }

  contains(x: number, z: number, margin = 0): boolean {
    for (const y of this.yards) {
      const dx = x - y.x, dz = z - y.z;
      if (Math.abs(dx * y.cos - dz * y.sin) < y.hw + margin && Math.abs(dx * y.sin + dz * y.cos) < y.hd + margin) return true;
    }
    return false;
  }

  /** Metres along a level line until it enters a yard, or max. A line that starts inside is stopped at once. */
  along(x: number, z: number, dx: number, dz: number, max: number): number {
    let best = max;
    for (const y of this.yards) {
      const ox = x - y.x, oz = z - y.z;
      const hit = slab(ox * y.cos - oz * y.sin, dx * y.cos - dz * y.sin, y.hw, ox * y.sin + oz * y.cos, dx * y.sin + dz * y.cos, y.hd);
      if (hit < best) best = hit;
    }
    return best;
  }
}

function slab(a: number, da: number, ha: number, b: number, db: number, hb: number): number {
  if ((da === 0 && Math.abs(a) > ha) || (db === 0 && Math.abs(b) > hb)) return Infinity;
  const a0 = da === 0 ? -Infinity : Math.min((-ha - a) / da, (ha - a) / da), a1 = da === 0 ? Infinity : Math.max((-ha - a) / da, (ha - a) / da);
  const b0 = db === 0 ? -Infinity : Math.min((-hb - b) / db, (hb - b) / db), b1 = db === 0 ? Infinity : Math.max((-hb - b) / db, (hb - b) / db);
  const near = Math.max(a0, b0, 0);
  return near > Math.min(a1, b1) ? Infinity : near;
}
