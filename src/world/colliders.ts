import type { CityJson, CollisionService } from '../core/contracts';
import { degToYaw } from '../core/contracts';

/** x, y, half width, half depth, top, 1 for vehicles only, bottom (the ground when left out). */
export type ColliderTable = Record<string, readonly (readonly [number, number, number, number, number, number?, number?])[]>;

/** Used only when an asset has no authored colliders: the lot behind its front line. */
const FALLBACK: readonly [RegExp, readonly [number, number, number, number, number]][] = [
  [/^BLDG_Shop_/, [0, 3.5, 2, 3.5, 4]],
  [/^BLDG_House_/, [0, 5, 4.5, 5, 4]],
  [/^PROP_UtilityPole$/, [0, 0, 0.18, 0.18, 8]],
  [/^PROP_StreetLight$/, [0, 0, 0.15, 0.15, 7]],
  [/^TREE_/, [0, 0, 0.25, 0.25, 4]],
];

/** Fills the collision service with every solid object of the city. Returns the number of boxes. */
export function addCityColliders(json: CityJson, table: ColliderTable, out: CollisionService): number {
  let count = 0;
  for (const [asset, rows] of Object.entries(json.instances)) {
    const fallback = FALLBACK.find(([re]) => re.test(asset));
    const boxes = table[asset] ?? (fallback ? [fallback[1]] : []);
    if (!boxes.length) continue;
    for (const [x, y, rot, scale] of rows) {
      const yaw = degToYaw(rot), c = Math.cos(yaw), s = Math.sin(yaw);
      for (const b of boxes) {
        // Asset space: x right, y backwards. World: local +Z is the front, so local z = -y.
        const lx = b[0] * scale, lz = -b[1] * scale;
        out.addBox({ x: x + lx * c + lz * s, z: -y - lx * s + lz * c, hw: b[2] * scale, hd: b[3] * scale, yaw, y0: (b[6] ?? 0) * scale, y1: b[4] * scale, vehiclesOnly: b[5] === 1 });
        count++;
      }
    }
  }
  out.finalize();
  return count;
}
