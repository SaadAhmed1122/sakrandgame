import type { CityJson, CollisionService } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { GATE, housesOf, solidParts, yardPieces } from './houses';

/** x, y, half width, half depth, top, 1 for vehicles only, bottom (the ground when left out). */
export type ColliderTable = Record<string, readonly (readonly [number, number, number, number, number, number?, number?])[]>;

/** Used only when an asset has no authored colliders: the lot behind its front line. */
const FALLBACK: readonly [RegExp, readonly [number, number, number, number, number]][] = [
  [/^BLDG_Shop_/, [0, 3.5, 2, 3.5, 4]],
  [/^BLDG_House_/, [0, 5, 4.5, 5, 4]],
  [/^PROP_UtilityPole$/, [0, 0, 0.18, 0.18, 8]],
  [/^PROP_LatticePylon$/, [0, 0, 0.31, 0.31, 9.4]],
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
  count += addHouses(json, out) + addDividers(json, out) + addPiers(json, out);
  out.finalize();
  return count;
}

/** Half the width of the divider, and its top as far as steps go: people climb over it, vehicles do not. */
const DIVIDER = 0.22, DIVIDER_TOP = 0.35;

function addDividers(json: CityJson, out: CollisionService): number {
  const rows = json.dividers ?? [];
  for (const [x0, y0, x1, y1] of rows) out.addBox({ x: (x0 + x1) / 2, z: -(y0 + y1) / 2, hw: Math.hypot(x1 - x0, y1 - y0) / 2, hd: DIVIDER, yaw: Math.atan2(y1 - y0, x1 - x0), y0: 0, y1: DIVIDER_TOP, vehiclesOnly: false });
  return rows.length;
}

/** The three columns of a pier, as scripts/blender/ground/street_parts.py draws them: metres from its middle, radius as a square. */
const COLUMNS = [-4.2, 0, 4.2], COLUMN = 0.5;

function addPiers(json: CityJson, out: CollisionService): number {
  const rows = json.piers ?? [];
  for (const [x, y, deg, top] of rows) for (const o of COLUMNS) {
    const a = (deg * Math.PI) / 180;
    out.addBox({ x: x - Math.sin(a) * o, z: -(y + Math.cos(a) * o), hw: COLUMN, hd: COLUMN, yaw: a, y0: 0, y1: top, vehiclesOnly: false });
  }
  return rows.length * COLUMNS.length;
}

/** Half the thickness of a yard wall, and height of the sill that keeps vehicles out of its gate. */
const WALL = 0.12, SILL = 0.5;

/** Houses with real outlines, and the walls around their yards. */
function addHouses(json: CityJson, out: CollisionService): number {
  let count = 0;
  for (const h of housesOf(json)) for (const [x, y, hw, hd, yaw] of solidParts(h.pts)) { out.addBox({ x, z: -y, hw, hd, yaw, y0: 0, y1: h.h, vehiclesOnly: false }); count++; }
  for (const wall of json.yards ?? []) {
    const [x0, y0, x1, y1, h, gate] = wall, yaw = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(yaw), s = Math.sin(yaw);
    const add = (a: number, b: number, top: number, vehiclesOnly: boolean): void => { const m = (a + b) / 2; out.addBox({ x: x0 + c * m, z: -(y0 + s * m), hw: (b - a) / 2, hd: WALL, yaw, y0: 0, y1: top, vehiclesOnly }); count++; };
    for (const [a, b] of yardPieces(wall)) add(a, b, h, false);
    // People step over the sill of a gate. A rickshaw that turns in the lane would catch its nose between the posts.
    if (gate) add(gate - GATE / 2, gate + GATE / 2, SILL, true);
  }
  return count;
}
