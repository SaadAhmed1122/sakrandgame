import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';
import { COVER_STRIDE, PATCH, type GroundCover, type Lot } from '../world/groundCover';
import { degToYaw } from '../core/contracts';
import type { AssetPack } from './assetPack';
import { InstancePool, writeMatrix } from './instancePool';
import type { Materials } from './materials';
import spec from './materials.json';

/** Metres the camera moves before the list is filled again. Plants shrink to nothing before the border, so nobody sees it. */
const MOVE = 3, HIGH_UP = 40;

/** Grass, weeds, stones and litter around the camera in one draw call: every instance holds all shapes and shows one, see COVER in shaders.ts. */
export class CoverRenderer {
  readonly mesh: THREE.InstancedMesh;
  private readonly pool: InstancePool;
  private readonly at = new THREE.Vector2(1e9, 0);
  private readonly m = new Float32Array(16);
  private readonly reach: number;

  constructor(private readonly cover: GroundCover, materials: Materials, quality: Quality) {
    const { reach, cap } = QUALITY[quality].cover;
    this.reach = reach;
    this.pool = new InstancePool(shapes(), materials.uber(['FOLIAGE', 'COVER'], { uReach: { value: reach } }), cap);
    this.mesh = this.pool.mesh; this.mesh.receiveShadow = true;
  }

  update(x: number, y: number, z: number): void {
    if (y > HIGH_UP) { this.mesh.visible = false; this.at.x = 1e9; return; }
    if (Math.hypot(x - this.at.x, z - this.at.y) < MOVE) return;
    this.at.set(x, z);
    const { pool, m } = this, r = this.reach + MOVE, r2 = r * r;
    pool.begin();
    for (let i = Math.floor((x - r) / PATCH); i <= Math.floor((x + r) / PATCH); i++) for (let j = Math.floor((z - r) / PATCH); j <= Math.floor((z + r) / PATCH); j++) {
      const p = this.cover.patch(i, j);
      for (let o = 0; o < p.length; o += COVER_STRIDE) {
        const dx = p[o]! - x, dz = p[o + 2]! - z;
        if (dx * dx + dz * dz > r2) continue;
        writeMatrix(m, 0, p[o]!, p[o + 1]!, p[o + 2]!, p[o + 3]!, p[o + 4]!);
        pool.push(m, 0, 0, p[o + 5]!, 0, 0);
      }
    }
    pool.end();
  }
}

/** The ground plan of every landmark: courtyards and forecourts are swept. */
export function landmarkLots(json: CityJson, pack: AssetPack): Lot[] {
  const out: Lot[] = [];
  for (const [name, rows] of Object.entries(json.instances)) {
    if (!name.startsWith('LANDMARK_') || !pack.has(name)) continue;
    const b = pack.geometry(name).boundingBox!, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    for (const r of rows) {
      const yaw = degToYaw(r[2]), c = Math.cos(yaw) * r[3], s = Math.sin(yaw) * r[3];
      out.push({ x: r[0] + cx * c + cz * s, z: -r[1] - cx * s + cz * c, hw: (b.max.x - b.min.x) / 2 * r[3], hd: (b.max.z - b.min.z) / 2 * r[3], yaw });
    }
  }
  return out;
}

/** The covered lanes of the bazaar: people walk there all day, so no grass grows, but paper lies about. */
export function bazaarLots(json: CityJson): Lot[] {
  return ['PROP_BazaarRoof', 'PROP_BazaarRoofB'].flatMap((name) => json.instances[name] ?? []).map((r) => ({ x: r[0], z: -r[1], hw: 4.6, hd: 3.1, yaw: degToYaw(r[2]), trodden: true }));
}

/** aMat.w names the shape: 0 plant (two crossed cards), 1 stone, 2 litter. The packer's layout, see assetPack.ts. */
function shapes(): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], mat: number[] = [], index: number[] = [];
  const add = (p: readonly number[], n: readonly number[], t: readonly number[], c: number, m: readonly number[]): void => {
    pos.push(...p); nrm.push(...n); uv.push(...t); const k = Math.sqrt(c / 2); col.push(k, k, k, 1); mat.push(...m);
  };
  const PLANT = [0, 12, 190, 0], STONE = [spec.layers.indexOf('Concrete'), 0, 190, 1], PAPER = [0, 0, 180, 2], pad = 3 / 1024;
  for (const [dx, dz] of [[0.36, 0.09], [-0.13, 0.35]] as const) { // the cell "drygrass" of T_Foliage; weeds use the one to its left
    const o = pos.length / 3;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) add([dx * s, t * 0.5 - 0.02, dz * s], [0, 1, 0], [s < 0 ? 0.75 + pad : 1 - pad, 0.25 - pad - t * (0.25 - 2 * pad)], 0.5 + t * 0.45, PLANT);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const rock = new THREE.OctahedronGeometry(0.11, 0), p = rock.getAttribute('position'), seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.map((q) => q.toFixed(3)).join();
    let id = seen.get(k);
    if (id === undefined) {
      id = pos.length / 3; seen.set(k, id);
      const w = 1 + 0.35 * Math.sin(id * 12.9);
      add([v[0]! * w * 1.25, v[1]! * w * 0.62 + 0.02, v[2]! * w], v.map((q) => q * 10), [v[0]! * 3, v[1]! * 3 + v[2]! * 2], 0.8, STONE);
    }
    index.push(id);
  }
  rock.dispose();
  const o = pos.length / 3;
  for (const [x, y, z] of [[-0.11, 0.015, -0.07], [-0.1, 0.02, 0.08], [0.01, 0.05, -0.08], [0, 0.035, 0.07], [0.12, 0.012, -0.05], [0.1, 0.045, 0.09]] as const) add([x, y, z], [0, 1, 0], [x, z], 0.9, PAPER);
  index.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4));
  return g.setIndex(index);
}
