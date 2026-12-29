import * as THREE from 'three';
import { GUN_IDS, type CrateView, type ItemId, type LootView } from '../core/battle';
import type { Quality } from '../core/contracts';
import type { AssetPack } from './assetPack';
import type { Materials } from './materials';

const MAX_VERTS = 20000, MAX_INDEX = 36000, NEAR = 12;
/** Metres at which things on the ground are still drawn. */
const REACH: Record<Quality, number> = { low: 34, medium: 48, high: 70 };
/** Small things are drawn a little larger, or nobody would find them on a phone. */
const SMALL = 1.4;
const TINT = [0, 0x8b9566, 0x5c7ea6, 0xb0444a] as const;

/** Mesh and size of every item. */
function look(id: ItemId): { mesh: string; scale: number; tint: number; flat: boolean } {
  if ((GUN_IDS as readonly string[]).includes(id)) return { mesh: `ARM_${id}`, scale: 1, tint: 0, flat: true };
  if (id === 'frag' || id === 'smoke' || id === 'stun') return { mesh: `ARM_${id}`, scale: SMALL, tint: 0, flat: false };
  const worn = /^(helmet|vest|pack)([123])$/.exec(id);
  return worn ? { mesh: `ITEM_${worn[1]!}`, scale: 1, tint: TINT[Number(worn[2]) as 1 | 2 | 3], flat: false } : { mesh: `ITEM_${id}`, scale: SMALL, tint: 0, flat: false };
}

/**
 * Everything that lies about, as one mesh and so one draw call instead of up to fifty. It is written again only when the set of things changes,
 * a few times a second while walking and never while standing.
 */
export class LootMesh {
  readonly mesh: THREE.Mesh;
  private readonly pos = new Float32Array(MAX_VERTS * 3); private readonly nrm = new Int8Array(MAX_VERTS * 4); private readonly uv = new Float32Array(MAX_VERTS * 2);
  private readonly col = new Uint8Array(MAX_VERTS * 4); private readonly mat = new Uint8Array(MAX_VERTS * 4); private readonly inst = new Float32Array(MAX_VERTS * 4); private readonly index = new Uint16Array(MAX_INDEX);
  private readonly geo = new THREE.BufferGeometry(); private readonly looks = new Map<ItemId, ReturnType<typeof look>>();
  private readonly m = new THREE.Matrix4(); private readonly turn = new THREE.Matrix4(); private readonly v = new THREE.Vector3();
  private verts = 0; private indices = 0; private key = -1; private readonly reach: number;

  constructor(private readonly pack: AssetPack, materials: Materials, quality: Quality) {
    const g = this.geo, add = (name: string, a: THREE.TypedArray, size: number, norm: boolean): void => { const b = new THREE.BufferAttribute(a, size, norm); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); };
    add('position', this.pos, 3, false); add('normal', this.nrm, 4, true); add('uv', this.uv, 2, false); add('aCol', this.col, 4, true); add('aMat', this.mat, 4, false); add('aInst', this.inst, 4, false);
    const i = new THREE.BufferAttribute(this.index, 1); i.setUsage(THREE.DynamicDrawUsage); g.setIndex(i);
    this.reach = REACH[quality];
    this.mesh = new THREE.Mesh(g, materials.uber([])); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
  }

  update(loot: readonly LootView[], crates: readonly CrateView[], x: number, z: number): void {
    let key = 17;
    for (const l of loot) { const d = Math.hypot(l.x - x, l.z - z); if (d < this.reach) key = (Math.imul(key, 31) + l.id * 2 + (d < NEAR ? 1 : 0)) | 0; }
    if (key === this.key) return;
    this.key = key; this.verts = this.indices = 0;
    for (const l of loot) { const d = Math.hypot(l.x - x, l.z - z); if (d < this.reach && !boxed(l, crates)) this.put(l, d < NEAR); }
    this.upload();
  }

  hide(): void { this.mesh.visible = false; this.key = -1; }
  dispose(): void { this.geo.dispose(); }

  private put(l: LootView, near: boolean): void {
    let k = this.looks.get(l.item);
    if (!k) this.looks.set(l.item, (k = look(l.item)));
    const g = this.pack.geometry(near ? k.mesh : `${k.mesh}_LOD1`), src = g.attributes, n = src.position!.count, idx = g.index!;
    if (this.verts + n > MAX_VERTS || this.indices + idx.count > MAX_INDEX) return;
    this.m.makeRotationY(l.yaw);
    if (k.flat) this.m.multiply(this.turn.makeRotationZ(Math.PI / 2)); // a gun lies on its side
    const e = this.m.elements, s = k.scale, at = this.verts, P = src.position!.array, N = src.normal!.array, lift = l.y + (k.flat ? 0.06 : 0.01);
    for (let i = 0; i < n; i++) {
      this.v.set(P[i * 3]! * s, P[i * 3 + 1]! * s, P[i * 3 + 2]! * s).applyMatrix4(this.m);
      const o = at + i, a = N[i * 4]!, b = N[i * 4 + 1]!, c = N[i * 4 + 2]!;
      this.pos[o * 3] = this.v.x + l.x; this.pos[o * 3 + 1] = this.v.y + lift; this.pos[o * 3 + 2] = this.v.z + l.z;
      this.nrm[o * 4] = e[0]! * a + e[4]! * b + e[8]! * c; this.nrm[o * 4 + 1] = e[1]! * a + e[5]! * b + e[9]! * c; this.nrm[o * 4 + 2] = e[2]! * a + e[6]! * b + e[10]! * c;
      this.inst[o * 4 + 2] = k.tint;
    }
    this.uv.set(src.uv!.array as Float32Array, at * 2); this.col.set(src.aCol!.array as Uint8Array, at * 4); this.mat.set(src.aMat!.array as Uint8Array, at * 4);
    for (let i = 0; i < idx.count; i++) this.index[this.indices + i] = idx.array[i]! + at;
    this.verts += n; this.indices += idx.count;
  }

  private upload(): void {
    for (const a of Object.values(this.geo.attributes) as THREE.BufferAttribute[]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.verts * a.itemSize); a.needsUpdate = true; }
    const i = this.geo.index!; i.clearUpdateRanges(); i.addUpdateRange(0, this.indices); i.needsUpdate = true;
    this.geo.setDrawRange(0, this.indices); this.mesh.visible = this.indices > 0;
  }
}

/** Things inside a box lie exactly where the box is. */
function boxed(l: LootView, crates: readonly CrateView[]): boolean {
  for (const c of crates) if (c.pose.x === l.x && c.pose.z === l.z) return true;
  return false;
}
