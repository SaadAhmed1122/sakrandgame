import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY, SHADOW_LAYER } from '../data/quality';
import type { AssetPack } from './assetPack';
import { InstancePool, writeMatrix } from './instancePool';
import type { Materials } from './materials';

const CELL = 64;

interface Kind {
  name: string; n: number; mats: Float32Array; inst: Float32Array; radius: number; height: number;
  near: InstancePool; far: InstancePool | null; shadow: InstancePool | null;
  d0: number; d1: number; cells: Map<number, Uint32Array>;
}

/** Draws every static object of the city with per-instance culling and two levels of detail. */
export class CityRenderer {
  readonly group = new THREE.Group();
  readonly shadowGroup = new THREE.Group();
  readonly farRange: number;
  private readonly kinds: Kind[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly pv = new THREE.Matrix4();
  private readonly last = new THREE.Matrix4();
  private readonly sphere = new THREE.Sphere();
  private detail = 1;
  private readonly lastShadow = new THREE.Vector3(1e9, 0, 0);

  constructor(pack: AssetPack, materials: Materials, json: CityJson, private readonly quality: Quality) {
    const r = QUALITY[quality].city;
    this.farRange = r.lod1;
    const solid = materials.uber([]), lit = materials.uber(['LITFRONT']), grand = materials.uber(['LITFRONT', 'FOLIAGE']), leaf = materials.uber(['FOLIAGE']), leafDepth = materials.depth('FOLIAGE');
    for (const [name, rows] of Object.entries(json.instances)) {
      if (!pack.has(name)) { console.warn(`No model for ${name}`); continue; }
      const tree = /^(TREE|FLORA)_/.test(name), building = name.startsWith('BLDG_'), landmark = name.startsWith('LANDMARK_');
      this.kinds.push(this.makeKind(pack, name, rows, tree ? leaf : landmark ? grand : building ? lit : solid, tree || landmark ? leafDepth : null));
    }
  }

  /** 1 is normal; less shows simple models closer and drops small things sooner. Buildings keep their range. */
  setDetail(k: number): void { this.detail = k; this.last.elements[0] = NaN; }

  /** Call once per frame before rendering. */
  update(camera: THREE.PerspectiveCamera): void {
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this.pv.equals(this.last)) return;
    this.last.copy(this.pv);
    this.frustum.setFromProjectionMatrix(this.pv);
    const { x, z } = camera.position;
    for (const k of this.kinds) this.fill(k, x, z);
  }

  /** Refills shadow casters around a point; cheap enough to run only after some movement. */
  updateShadows(x: number, z: number): boolean {
    const r = QUALITY[this.quality].shadow?.casters ?? 0;
    if (!r || (Math.abs(x - this.lastShadow.x) < 2 && Math.abs(z - this.lastShadow.z) < 2)) return false;
    this.lastShadow.set(x, 0, z);
    for (const k of this.kinds) {
      if (!k.shadow) continue;
      k.shadow.begin();
      const reach = r + k.radius;
      this.eachCell(k, x, z, reach, (ids) => {
        for (const i of ids) { const dx = k.mats[i * 16 + 12]! - x, dz = k.mats[i * 16 + 14]! - z; if (dx * dx + dz * dz < reach * reach) k.shadow!.push(k.mats, i * 16, 0, 0, 0, 0); }
      });
      k.shadow.end();
    }
    return true;
  }

  dispose(): void { for (const k of this.kinds) { k.near.dispose(); k.far?.dispose(); k.shadow?.dispose(); } }

  private makeKind(pack: AssetPack, name: string, rows: number[][], material: THREE.Material, depth: THREE.Material | null): Kind {
    const { city: r, shadow } = QUALITY[this.quality], landmark = name.startsWith('LANDMARK_'), geo = pack.geometry(name), lodName = `${name}_LOD1`;
    const lod = pack.has(lodName) ? pack.geometry(lodName) : null, box = geo.boundingBox!, n = rows.length;
    const size = box.getSize(new THREE.Vector3()), radius = Math.hypot(Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), Math.max(Math.abs(box.min.z), Math.abs(box.max.z)));
    const small = name.startsWith('PROP_') ? THREE.MathUtils.clamp(Math.max(size.y, size.x) / 6, 0.45, 1) : 1;
    const cap = (d: number): number => Math.min(n, landmark ? n : Math.ceil(Math.max(24, n * Math.min(1, (d * d) / 90000))) + 60);
    const d0 = landmark ? r.landmark0 + radius : r.lod0 * Math.max(0.7, small), d1 = landmark ? 5000 : r.lod1 * small;
    const kind: Kind = {
      name, n, radius, height: box.max.y, d0: lod ? d0 : d1, d1, mats: new Float32Array(n * 16), inst: new Float32Array(n * 2), cells: new Map(),
      near: new InstancePool(geo, material, cap(lod ? d0 * 1.5 : d1)), far: lod ? new InstancePool(lod, material, cap(d1 * 1.3)) : null,
      shadow: shadow ? new InstancePool(landmark ? geo : lod ?? geo, material, cap(shadow.casters * 2)) : null,
    };
    this.fillStatic(kind, rows, name);
    this.group.add(kind.near.mesh);
    kind.near.mesh.receiveShadow = true;
    if (kind.far) { kind.far.mesh.receiveShadow = true; this.group.add(kind.far.mesh); }
    if (kind.shadow) { kind.shadow.mesh.castShadow = true; kind.shadow.mesh.layers.set(SHADOW_LAYER); if (depth) kind.shadow.mesh.customDepthMaterial = depth; this.shadowGroup.add(kind.shadow.mesh); }
    return kind;
  }

  private fillStatic(k: Kind, rows: number[][], name: string): void {
    const lists = new Map<number, number[]>(), shop = name.startsWith('BLDG_Shop'), house = name.startsWith('BLDG_House');
    rows.forEach((r, i) => {
      const x = r[0]!, z = -r[1]!;
      writeMatrix(k.mats, i * 16, x, 0, z, degToYaw(r[2]!), r[3]!);
      k.inst[i * 2] = r[4]!;
      // Share of fronts with lights on: most shops, some homes.
      k.inst[i * 2 + 1] = shop ? ((i * 7) % 10 < 7 ? 1 : 0.12) : house ? ((i * 5) % 9 < 3 ? 0.35 : 0.05) : 0.55;
      const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL)), list = lists.get(key);
      if (list) list.push(i); else lists.set(key, [i]);
    });
    for (const [key, list] of lists) k.cells.set(key, Uint32Array.from(list));
  }

  private eachCell(k: Kind, x: number, z: number, reach: number, fn: (ids: Uint32Array) => void): void {
    if (k.n < 80) { for (const ids of k.cells.values()) fn(ids); return; }
    const x0 = Math.floor((x - reach) / CELL), x1 = Math.floor((x + reach) / CELL), z0 = Math.floor((z - reach) / CELL), z1 = Math.floor((z + reach) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const ids = k.cells.get(cellKey(i, j)); if (ids) fn(ids); }
  }

  private fill(k: Kind, x: number, z: number): void {
    const { near, far, mats, inst } = k, reach = k.name.startsWith('PROP_') ? k.d1 * this.detail : k.d1, d0 = (k.d0 * this.detail) ** 2, d1 = (reach + k.radius) ** 2, s = this.sphere;
    near.begin(); far?.begin();
    s.radius = Math.max(k.radius, k.height * 0.6);
    this.eachCell(k, x, z, reach + k.radius, (ids) => {
      for (const i of ids) {
        const o = i * 16, px = mats[o + 12]!, pz = mats[o + 14]!, dx = px - x, dz = pz - z, d = dx * dx + dz * dz;
        if (d > d1) continue;
        s.center.set(px, k.height * 0.5, pz);
        if (!this.frustum.intersectsSphere(s)) continue;
        (d < d0 || !far ? near : far).push(mats, o, inst[i * 2]!, 1, 0, inst[i * 2 + 1]!);
      }
    });
    near.end(); far?.end();
  }
}

const cellKey = (x: number, z: number): number => (x + 2048) * 4096 + (z + 2048);
