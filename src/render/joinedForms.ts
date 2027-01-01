import * as THREE from 'three';
import { SHADOW_LAYER } from '../data/quality';
import { distance, FixedGroup, nearest } from './tiles';

/** One model with all its places: matrices of 16 numbers, and three numbers for the shader (variant, light in front, goods). */
export interface Form {
  geometry: THREE.BufferGeometry; n: number; mats: Float32Array; inst: Float32Array;
  /** Metres: the detailed model stands in for it up to `near`; it ends at `far`, or sooner on a slow device when `shrinks`. */
  near: number; far: number; shrinks: boolean;
  /** Shops and offices: light from their fronts falls on them after dark. */
  lit: boolean;
}
export interface JoinOptions {
  /** Metres: edge of a square that is drawn with one call. */
  tile: number;
  casts: boolean;
}
interface Thing { form: Form; i: number }
/** `things` begin with those that are visible from farthest away. `ends`: a distance, and how many indices are needed from there on. */
interface Tile { x: number; z: number; things: Thing[]; ends: { far: number; count: number }[]; mesh: THREE.Mesh<THREE.BufferGeometry> | null }

/** Metres beyond the range where a square is made ready, and where it is given back. */
const AHEAD = 30, BEHIND = 90;
/** Metres the camera moves before squares are chosen again. */
const STEP = 4;
/** Milliseconds for each picture, and the distance in metres that counts as a jump to another place, where everything is built at once. */
const SLICE = 0.8, JUMP = 60;
/** Things between two looks at the clock. */
const HANDFUL = 6;

/**
 * Simple forms of shops, poles, carts and other things some way off. Each has few triangles, but there are many kinds, and every kind would need a draw call of its own.
 * So they are joined by place. All of them stay in the graphics card: its program leaves out those that are close enough for the detailed model (see JOINED in shaders.ts).
 */
export class JoinedForms {
  readonly group = new FixedGroup();
  /** For the shader: x and z of the camera when the detailed models were last chosen, and the share of the distances that holds on a slow device. */
  readonly spot: THREE.IUniform<THREE.Vector3> = { value: new THREE.Vector3(0, 0, 1) };
  private readonly tiles = new Map<string, Tile>(); private readonly list: Tile[] = [];
  private readonly last = new THREE.Vector3(1e9, 0, 0);
  /** How far away a square is still drawn: as far as anything in it can be seen. */
  private range = 0;
  private job: Generator<undefined> | null = null;
  private ready = false;

  private readonly material: THREE.Material;

  constructor(material: (uniforms: Record<string, THREE.IUniform>) => THREE.Material, private readonly o: JoinOptions) { this.material = material({ uSpot: this.spot }); }

  add(form: Form): void {
    const size = this.o.tile; this.range = Math.max(this.range, form.far);
    for (let i = 0; i < form.n; i++) {
      const a = Math.floor(form.mats[i * 16 + 12]! / size), b = Math.floor(form.mats[i * 16 + 14]! / size), key = `${a},${b}`; let t = this.tiles.get(key);
      if (!t) { t = { x: (a + 0.5) * size, z: (b + 0.5) * size, things: [], ends: [], mesh: null }; this.tiles.set(key, t); this.list.push(t); }
      t.things.push({ form, i });
    }
  }

  /** Call when the detailed models are chosen. */
  choose(x: number, z: number, detail: number): void { this.spot.value.set(x, z, detail); }

  /** Call once per picture. Height does not count: from a plane the streets look the same. */
  update(at: THREE.Vector3): void {
    const moved = Math.hypot(at.x - this.last.x, at.z - this.last.z), jump = moved > JUMP;
    if (moved > STEP) {
      this.last.set(at.x, 0, at.z); this.ready = false;
      for (const t of this.list) if (t.mesh && distance(t, this.o.tile, this.last) > this.range + BEHIND) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh = null; }
      this.look();
    }
    if (jump) this.job = null;
    if (!this.ready) this.work(jump);
  }

  dispose(): void { for (const t of this.list) { t.mesh?.geometry.dispose(); t.mesh = null; } this.group.clear(); this.material.dispose(); }

  /** Small things end sooner than the square they are in, so a distant square is drawn without them. */
  private look(): void {
    for (const t of this.list) {
      if (!t.mesh) continue;
      const d = distance(t, this.o.tile, this.last) - STEP; let count = 0;
      for (const e of t.ends) if (e.far > d) count = e.count;
      t.mesh.visible = count > 0 && d + STEP < this.range; t.mesh.geometry.setDrawRange(0, count);
    }
  }

  private work(all: boolean): void {
    const end = performance.now() + SLICE;
    do {
      if (!this.job) {
        const t = nearest(this.list, this.o.tile, this.last, this.range + (all ? 0 : AHEAD), (q) => !q.mesh);
        if (!t) { this.ready = !all; break; }
        this.job = this.build(t);
      }
      if (this.job.next().done) { this.job = null; if (!all) break; } // one new square for each picture goes to the graphics card
    } while (all || performance.now() < end);
    this.look();
  }

  private *build(t: Tile): Generator<undefined> {
    let corners = 0, edges = 0, n = 0;
    t.things.sort((a, b) => b.form.far - a.form.far); t.ends = [];
    for (const { form: { geometry: g, far } } of t.things) {
      corners += g.attributes.position!.count; edges += g.index!.count;
      const last = t.ends.at(-1); if (last?.far === far) last.count = edges; else t.ends.push({ far, count: edges });
    }
    const to = new Sheet(corners, edges);
    for (const { form, i } of t.things) { to.put(form, i); if (++n % HANDFUL === 0) yield; }
    const mesh = new THREE.Mesh(to.build(), this.material);
    mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.visible = false;
    if (this.o.casts) { mesh.castShadow = true; mesh.layers.enable(SHADOW_LAYER); }
    t.mesh = mesh; this.group.add(mesh);
  }
}

/** Corners in the layout of the asset pack, moved to their place on the map. */
class Sheet {
  private readonly pos: Float32Array; private readonly nrm: Int8Array; private readonly uv: Float32Array; private readonly col: Uint8Array; private readonly mat: Uint8Array;
  private readonly inst: Float32Array; private readonly spot: Float32Array; private readonly index: Uint16Array | Uint32Array;
  private v = 0; private i = 0;

  constructor(private readonly corners: number, edges: number) {
    this.pos = new Float32Array(corners * 3); this.nrm = new Int8Array(corners * 4); this.uv = new Float32Array(corners * 2); this.col = new Uint8Array(corners * 4); this.mat = new Uint8Array(corners * 4);
    this.inst = new Float32Array(corners * 4); this.spot = new Float32Array(corners * 4); this.index = corners < 65536 ? new Uint16Array(edges) : new Uint32Array(edges);
  }

  put(f: Form, at: number): void {
    const a = f.geometry.attributes, p = a.position!.array, n = a.normal!.array, count = a.position!.count, m = f.mats, o = at * 16, v0 = this.v;
    const c = m[o]!, s = m[o + 8]!, size = m[o + 5]!, x = m[o + 12]!, z = m[o + 14]!, turn = Math.hypot(c, s) || 1, cn = c / turn, sn = s / turn;
    const variant = f.inst[at * 3]!, light = f.lit ? f.inst[at * 3 + 1]! : 0, goods = f.inst[at * 3 + 2]!, far = f.shrinks ? -f.far : f.far;
    for (let k = 0; k < count; k++) {
      const q = v0 + k, px = p[k * 3]!, pz = p[k * 3 + 2]!, nx = n[k * 4]!, nz = n[k * 4 + 2]!;
      this.pos[q * 3] = px * c + pz * s + x; this.pos[q * 3 + 1] = p[k * 3 + 1]! * size; this.pos[q * 3 + 2] = pz * c - px * s + z;
      this.nrm[q * 4] = nx * cn + nz * sn; this.nrm[q * 4 + 1] = n[k * 4 + 1]!; this.nrm[q * 4 + 2] = nz * cn - nx * sn;
      this.inst[q * 4] = variant; this.inst[q * 4 + 1] = 1; this.inst[q * 4 + 2] = goods; this.inst[q * 4 + 3] = light;
      this.spot[q * 4] = x; this.spot[q * 4 + 1] = z; this.spot[q * 4 + 2] = f.near; this.spot[q * 4 + 3] = far;
    }
    this.uv.set(a.uv!.array, v0 * 2); this.col.set(a.aCol!.array, v0 * 4); this.mat.set(a.aMat!.array, v0 * 4);
    const from = f.geometry.index!.array;
    for (let k = 0; k < from.length; k++) this.index[this.i++] = from[k]! + v0;
    this.v += count;
  }

  build(): THREE.BufferGeometry {
    if (this.v !== this.corners || this.i !== this.index.length) throw new Error('A square of simple forms is not complete');
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(this.mat, 4));
    g.setAttribute('aInst', new THREE.BufferAttribute(this.inst, 4)); g.setAttribute('aSpot', new THREE.BufferAttribute(this.spot, 4));
    g.setIndex(new THREE.BufferAttribute(this.index, 1)); g.computeBoundingSphere();
    return g;
  }
}
