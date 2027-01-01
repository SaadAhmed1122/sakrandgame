import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY, SHADOW_LAYER } from '../data/quality';
import { goodsBySign, isRealShop } from '../data/shopGoods';
import { restsToday, shopSeed } from '../data/shopHours';
import type { AssetPack } from './assetPack';
import { ContactShadows } from './contactShadows';
import { InstancePool, writeMatrix } from './instancePool';
import { JoinedForms } from './joinedForms';
import type { Materials } from './materials';
import { thinLeaves } from './thinLeaves';
import { frontLight } from './nightLights';
import { FixedGroup } from './tiles';

/** Numbers kept for every instance: variant, light in front of it, and the photograph of its goods (0: closed or none). */
const INST = 3;
const CELL = 64, CONTACT = 34;
/** The lists are refilled after this much movement (metres) or turning (cosine of 2.5 degrees); they reach that much beyond the picture. */
const STEP = 0.8, TURN = Math.cos((2.5 * Math.PI) / 180), MARGIN_FOV = 8;

/** These stay apart: how they are lit, or how they swing, depends on which way each one faces. */
const APART = /^PROP_(WallStall|StreetBanner)$/;
/** One landmark gets its details in this many pictures: unpacking a large one takes a few milliseconds. */
const REFINE = 6;
/** Metres: edge of a square of landmarks. They are seen from everywhere, and all their simple forms together are 25,000 triangles. */
const WIDE = 1200;

interface Kind {
  name: string; n: number; mats: Float32Array; inst: Float32Array; radius: number; height: number;
  near: InstancePool; far: InstancePool | null; shadow: InstancePool | null;
  /** Its simple form is drawn with those of other things, see joinedForms.ts. */
  joined: boolean;
  d0: number; d1: number; cells: Map<number, Uint32Array>;
  /** Where it touches the ground, null for landmarks: too large and irregular for a box. */
  foot: Foot | null;
}
/** A landmark that shows its simple form until its details have arrived. */
interface Rough { kind: Kind; material: THREE.Material; depth: THREE.Material | null; x: number; z: number }
interface Foot { x: number; z: number; hw: number; hd: number; soft: number; strength: number }

/** Draws every static object of the city with per-instance culling and two levels of detail. */
export class CityRenderer {
  readonly group = new FixedGroup();
  readonly shadowGroup = new FixedGroup();
  /** Simple forms of ordinary things, and of landmarks. */
  readonly street: JoinedForms; readonly grand: JoinedForms;
  readonly farRange: number;
  private readonly kinds: Kind[] = []; private readonly rough: Rough[] = []; private frame = 0;
  private readonly frustum = new THREE.Frustum();
  private readonly pv = new THREE.Matrix4();
  private readonly wide = new THREE.PerspectiveCamera();
  private readonly lastAt = new THREE.Vector3(1e9, 0, 0); private readonly lastDir = new THREE.Vector3(); private readonly dir = new THREE.Vector3(); private lastFov = 0; private lastAspect = 0;
  private readonly sphere = new THREE.Sphere();
  private detail = 1;
  private readonly goods: ReadonlyMap<number, number>;
  private readonly lastShadow = new THREE.Vector3(1e9, 0, 0);

  constructor(private readonly pack: AssetPack, materials: Materials, json: CityJson, private readonly quality: Quality) {
    const r = QUALITY[quality].city;
    this.goods = goodsBySign(json.shops);
    this.farRange = r.lod1;
    this.street = new JoinedForms((uniforms) => materials.uber(['LITFRONT', 'JOINED'], uniforms), { tile: r.formTile, casts: true });
    this.grand = new JoinedForms((uniforms) => materials.uber(['LITFRONT', 'FOLIAGE', 'JOINED'], uniforms), { tile: WIDE, casts: false });
    const solid = materials.uber([]), lit = materials.uber(['LITFRONT']), grand = materials.uber(['LITFRONT', 'FOLIAGE']), leaf = materials.leaves(), leafDepth = materials.depth('FOLIAGE');
    for (const [name, rows] of Object.entries(json.instances)) {
      if (!pack.has(name)) { console.warn(`No model for ${name}`); continue; }
      const tree = /^(TREE|FLORA)_/.test(name), building = name.startsWith('BLDG_'), landmark = name.startsWith('LANDMARK_');
      const material = tree ? leaf : landmark ? grand : building ? lit : solid, depth = tree || landmark ? leafDepth : null, kind = this.makeKind(pack, name, rows, material, depth);
      this.kinds.push(kind);
      if (!pack.ready(name)) this.rough.push({ kind, material, depth, x: rows[0]![0]!, z: -rows[0]![1]! });
    }
  }

  /** 1 is normal; less shows simple models closer and drops small things sooner. Buildings keep their range. */
  setDetail(k: number): void { this.detail = k; this.lastAt.x = 1e9; }

  /** Call once per frame before rendering. True when the lists were filled again, because the camera moved or turned. */
  update(camera: THREE.PerspectiveCamera): boolean {
    if (this.rough.length && ++this.frame % REFINE === 0) this.refine(camera.position);
    this.street.update(camera.position); this.grand.update(camera.position);
    camera.getWorldDirection(this.dir);
    if (camera.position.distanceToSquared(this.lastAt) < STEP * STEP && this.dir.dot(this.lastDir) > TURN && Math.abs(camera.fov - this.lastFov) < 1 && camera.aspect === this.lastAspect) return false;
    this.lastAt.copy(camera.position); this.lastDir.copy(this.dir); this.lastFov = camera.fov; this.lastAspect = camera.aspect;
    const w = this.wide;
    w.fov = camera.fov + MARGIN_FOV; w.aspect = camera.aspect; w.near = camera.near; w.far = camera.far; w.updateProjectionMatrix();
    this.pv.multiplyMatrices(w.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pv);
    const { x, z } = camera.position;
    this.street.choose(x, z, this.detail); this.grand.choose(x, z, this.detail);
    for (const k of this.kinds) this.fill(k, x, z);
    return true;
  }

  /** Refills shadow casters around a point; cheap enough to run only after some movement. */
  updateShadows(x: number, z: number): boolean {
    const r = QUALITY[this.quality].shadow.casters;
    if (Math.abs(x - this.lastShadow.x) < 2 && Math.abs(z - this.lastShadow.z) < 2) return false;
    this.lastShadow.set(x, 0, z);
    for (const k of this.kinds) {
      if (!k.shadow) continue;
      k.shadow.begin();
      const reach = r + k.radius;
      this.eachCell(k, x, z, reach, (ids) => {
        for (const i of ids) { const dx = k.mats[i * 16 + 12]! - x, dz = k.mats[i * 16 + 14]! - z; if (dx * dx + dz * dz < reach * reach) k.shadow!.pushFixed(i, k.mats, i * 16, 0, 0, 0, 0); }
      });
      k.shadow.endFixed();
    }
    return true;
  }

  /** Soft dark borders where buildings, props and trunks near the camera meet the ground. */
  addContact(out: ContactShadows, x: number, z: number): void {
    for (const k of this.kinds) {
      const f = k.foot;
      if (!f) continue;
      const reach = Math.min(CONTACT, k.d1) + k.radius;
      this.eachCell(k, x, z, reach, (ids) => {
        for (const i of ids) {
          const o = i * 16, m = k.mats, px = m[o + 12]!, pz = m[o + 14]!, dx = px - x, dz = pz - z;
          if (dx * dx + dz * dz > reach * reach) continue;
          this.sphere.center.set(px, 0, pz); this.sphere.radius = k.radius + 1;
          if (!this.frustum.intersectsSphere(this.sphere)) continue;
          const c = m[o]!, s = m[o + 8]!, size = Math.hypot(c, s);
          out.add(px + c * f.x + s * f.z, 0, pz - s * f.x + c * f.z, Math.atan2(s, c), f.hw * size, f.hd * size, f.soft, f.strength);
        }
      });
    }
  }

  dispose(): void { for (const k of this.kinds) { k.near.dispose(); k.far?.dispose(); k.shadow?.dispose(); } this.street.dispose(); this.grand.dispose(); }

  private makeKind(pack: AssetPack, name: string, rows: number[][], material: THREE.Material, depth: THREE.Material | null): Kind {
    const { city: r, shadow, thinTrees } = QUALITY[this.quality], landmark = name.startsWith('LANDMARK_'), lodName = `${name}_LOD1`;
    const shape = (id: string, far: boolean): THREE.BufferGeometry => thinTrees && name.startsWith('TREE_') ? thinLeaves(pack.geometry(id), far) : pack.geometry(id);
    const lod = pack.has(lodName) ? shape(lodName, true) : null, geo = pack.ready(name) || !lod ? shape(name, false) : lod, box = pack.box(name), n = rows.length;
    const size = box.getSize(new THREE.Vector3()), radius = Math.hypot(Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), Math.max(Math.abs(box.min.z), Math.abs(box.max.z)));
    const small = name.startsWith('PROP_') ? THREE.MathUtils.clamp(Math.max(size.y, size.x) / 6, 0.45, 1) : 1;
    const cap = (d: number): number => Math.min(n, landmark ? n : Math.ceil(Math.max(24, n * Math.min(1, (d * d) / 90000))) + 60);
    const d0 = landmark ? r.landmark0 + radius : r.lod0 * Math.max(0.7, small), d1 = landmark ? 5000 : r.lod1 * small, joined = lod !== null && !name.startsWith('TREE_') && !APART.test(name);
    const kind: Kind = {
      name, n, radius, joined, height: box.max.y, d0: lod ? d0 : d1, d1, mats: new Float32Array(n * 16), inst: new Float32Array(n * INST), cells: new Map(), foot: footOf(name, box),
      near: new InstancePool(geo, material, cap(lod ? d0 * 1.5 : d1)), far: lod && !joined ? new InstancePool(lod, material, cap(d1 * 1.3)) : null,
      shadow: joined && !landmark ? null : new InstancePool(landmark ? geo : lod ?? geo, material, cap(shadow.casters * 2)), // the joined forms throw their own
    };
    this.fillStatic(kind, rows, name);
    if (joined) (landmark ? this.grand : this.street).add({ geometry: lod, n, mats: kind.mats, inst: kind.inst, near: d0, far: d1 + radius, shrinks: name.startsWith('PROP_'), lit: !name.startsWith('PROP_') });
    this.group.add(kind.near.mesh);
    kind.near.mesh.receiveShadow = true;
    if (kind.far) { kind.far.mesh.receiveShadow = true; this.group.add(kind.far.mesh); }
    if (kind.shadow) { this.castOnly(kind.shadow, depth); this.shadowGroup.add(kind.shadow.mesh); }
    return kind;
  }

  /** Gives the nearest landmark that is still rough its detailed model, once the file is there. */
  private refine(at: THREE.Vector3): void {
    if (!this.pack.ready(this.rough[0]!.kind.name)) return; // all of them come in one file
    let best = 0, d = Infinity;
    this.rough.forEach((r, i) => { const e = (r.x - at.x) ** 2 + (r.z - at.z) ** 2; if (e < d) { d = e; best = i; } });
    const { kind: k, material, depth } = this.rough.splice(best, 1)[0]!, geo = this.pack.geometry(k.name);
    const near = new InstancePool(geo, material, k.near.capacity), shadow = new InstancePool(geo, material, k.shadow!.capacity);
    near.mesh.receiveShadow = true; this.castOnly(shadow, depth);
    this.group.remove(k.near.mesh); this.shadowGroup.remove(k.shadow!.mesh); k.near.dispose(); k.shadow!.dispose();
    this.group.add(near.mesh); this.shadowGroup.add(shadow.mesh); k.near = near; k.shadow = shadow;
    this.lastAt.x = 1e9; this.lastShadow.x = 1e9; // both lists are filled again
  }

  private castOnly(pool: InstancePool, depth: THREE.Material | null): void { pool.mesh.castShadow = true; pool.mesh.layers.set(SHADOW_LAYER); if (depth) pool.mesh.customDepthMaterial = depth; }

  private fillStatic(k: Kind, rows: number[][], name: string): void {
    const lists = new Map<number, number[]>();
    rows.forEach((r, i) => {
      const x = r[0]!, z = -r[1]!;
      writeMatrix(k.mats, i * 16, x, 0, z, degToYaw(r[2]!), r[3]!);
      k.inst[i * INST] = r[4]!; k.inst[i * INST + 1] = frontLight(name, i); k.inst[i * INST + 2] = this.goodsOf(name, r);
      const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL)), list = lists.get(key);
      if (list) list.push(i); else lists.set(key, [i]);
    });
    for (const [key, list] of lists) k.cells.set(key, Uint32Array.from(list));
  }

  private goodsOf(name: string, r: number[]): number {
    if (name === 'PROP_WallStall') return r[4]! + 1; // its variant is the trade
    if (!name.startsWith('BLDG_Shop_') || restsToday(shopSeed(r[0]!, r[1]!), isRealShop(r[4]!))) return 0;
    return this.goods.get(r[4]!) ?? 0;
  }

  private eachCell(k: Kind, x: number, z: number, reach: number, fn: (ids: Uint32Array) => void): void {
    if (k.n < 80) { for (const ids of k.cells.values()) fn(ids); return; }
    const x0 = Math.floor((x - reach) / CELL), x1 = Math.floor((x + reach) / CELL), z0 = Math.floor((z - reach) / CELL), z1 = Math.floor((z + reach) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const ids = k.cells.get(cellKey(i, j)); if (ids) fn(ids); }
  }

  private fill(k: Kind, x: number, z: number): void {
    const { near, far, mats, inst } = k, reach = k.name.startsWith('PROP_') ? k.d1 * this.detail : k.d1, d0 = (k.d0 * this.detail) ** 2, end = k.joined ? d0 : (reach + k.radius) ** 2, s = this.sphere;
    near.begin(); far?.begin();
    s.radius = Math.max(k.radius, k.height * 0.6) + STEP;
    this.eachCell(k, x, z, k.joined ? k.d0 * this.detail : reach + k.radius, (ids) => {
      for (const i of ids) {
        const o = i * 16, px = mats[o + 12]!, pz = mats[o + 14]!, dx = px - x, dz = pz - z, d = dx * dx + dz * dz;
        if (d > end) continue;
        s.center.set(px, k.height * 0.5, pz);
        if (!this.frustum.intersectsSphere(s)) continue;
        (d < d0 || !far ? near : far).pushFixed(i, mats, o, inst[i * INST]!, 1, inst[i * INST + 2]!, inst[i * INST + 1]!);
      }
    });
    near.endFixed(); far?.endFixed();
  }
}

function footOf(name: string, box: THREE.Box3): Foot | null {
  if (name.startsWith('LANDMARK_')) return null;
  // Fronts stand at z = 0 and the body runs back from there; awnings and signs hang over it.
  if (name.startsWith('BLDG_')) { const hw = name.startsWith('BLDG_Shop') ? 2 : 4.5, back = Math.max(-box.min.z, 1); return { x: 0, z: -back / 2, hw: hw - 0.1, hd: back / 2, soft: 1.1, strength: 0.5 }; }
  if (box.min.y > 0.4 || name === 'PROP_StreetBanner' || name === 'PROP_StringLights') return null; // hangs in the air
  const w = box.max.x - box.min.x, d = box.max.z - box.min.z, tall = box.max.y > 3.2;
  if (tall && !name.startsWith('TREE_') && Math.max(w, d) > 3) return null; // canopies and boards on thin posts
  if (tall || name.startsWith('TREE_')) return { x: 0, z: 0, hw: 0.08, hd: 0.08, soft: 0.6, strength: 0.6 };
  return { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, hw: w * 0.42, hd: d * 0.42, soft: 0.32, strength: 0.62 };
}

const cellKey = (x: number, z: number): number => (x + 2048) * 4096 + (z + 2048);
