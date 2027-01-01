import * as THREE from 'three';
import spec from './materials.json';

export type Material = keyof typeof spec.materials;
export type Colour = number | readonly [number, number, number];
export type P3 = readonly [number, number, number];

/** Base colours in materials.json are sRGB, as in scripts/build_assets.mjs. */
const linear = (c: number): number => c ** 2.2;
export const shade = (c: Colour, k: number): Colour => (typeof c === 'number' ? c * k : [c[0] * k, c[1] * k, c[2] * k]);

interface Finish { scale: number; base: P3; layer: number; kind: number; rough: number; metal: number }
const finishes = new Map<Material, Finish>();
function finishOf(name: Material): Finish {
  let f = finishes.get(name);
  if (!f) {
    const m: { layer: string; uv?: number; base?: number[]; kind?: number; rough?: number; metal?: number } = spec.materials[name];
    f = { scale: m.uv ?? 1, base: [linear(m.base?.[0] ?? 1), linear(m.base?.[1] ?? 1), linear(m.base?.[2] ?? 1)], layer: spec.layers.indexOf(m.layer), kind: m.kind ?? 0, rough: Math.round((m.rough ?? 1) * 200), metal: Math.round((m.metal ?? 0) * 255) };
    finishes.set(name, f);
  }
  return f;
}

/** A list of numbers that grows without making a new one for every number. */
class Stack<T extends Float32Array | Int8Array | Uint8Array | Uint32Array> {
  n = 0;
  constructor(private a: T) {}
  /** Room for `more` numbers, which the caller writes from `n` on. */
  open(more: number): T {
    if (this.n + more > this.a.length) { const b = new (this.a.constructor as new (n: number) => T)((this.n + more) * 2); b.set(this.a); this.a = b; }
    return this.a;
  }
  push(v: number): void { this.open(1)[this.n++] = v; }
  /** The numbers so far, as a list of their own. */
  copy(): T { return this.a.slice(0, this.n) as T; }
  get used(): T { return this.a.subarray(0, this.n) as T; }
}

const QUAD: readonly number[] = [0, 1, 2, 0, 2, 3];
/** Collects flat faces in the layout of the asset pack. The index holds the house, then thin things, and at the end a plain copy that throws the shadow. Use one sheet again and again: its lists keep their size. */
export class HouseSheet {
  private readonly pos = new Stack(new Float32Array(60000)); private readonly nrm = new Stack(new Int8Array(80000)); private readonly uv = new Stack(new Float32Array(40000));
  private readonly col = new Stack(new Uint8Array(80000)); private readonly mat = new Stack(new Uint8Array(80000)); private readonly inst = new Stack(new Float32Array(80000));
  private readonly body = new Stack(new Uint32Array(30000)); private readonly fine = new Stack(new Uint32Array(30000)); private readonly cast = new Stack(new Uint32Array(10000));
  /** Shade and share of lit windows of the house that is being built. */
  tint = 0; light = 0;
  private into = this.body;
  /** Thin things that nobody sees from far away. */
  thin(draw: () => void): void { this.into = this.fine; draw(); this.into = this.body; }
  /** The plain copy for the shadow map. */
  simple(draw: () => void): void { this.into = this.cast; draw(); this.into = this.body; }

  /** A flat face. Corners counter-clockwise as seen from outside; `at` are texture metres per corner; one colour, or one for each corner of a face with four. */
  face(corners: readonly P3[], at: readonly (readonly [number, number])[], normal: P3, material: Material, colour: Colour | readonly Colour[] = 1, triangles = QUAD): void {
    const f = finishOf(material), n = corners.length, first = this.pos.n / 3, each = Array.isArray(colour) && n !== 3 && colour.length === n;
    const pos = this.pos.open(n * 3), nrm = this.nrm.open(n * 4), uv = this.uv.open(n * 2), col = this.col.open(n * 4), mat = this.mat.open(n * 4), inst = this.inst.open(n * 4);
    for (let i = 0; i < n; i++) {
      const p = corners[i]!, c = (each ? (colour as readonly Colour[])[i]! : colour) as Colour, t = at[i]!;
      for (let k = 0; k < 3; k++) { pos[this.pos.n++] = p[k]!; nrm[this.nrm.n++] = normal[k]! * 127; col[this.col.n++] = 255 * Math.sqrt(Math.min(1, ((typeof c === 'number' ? c : c[k]!) * f.base[k]!) / 2)); }
      nrm[this.nrm.n++] = 0; col[this.col.n++] = 255; uv[this.uv.n++] = t[0] * f.scale; uv[this.uv.n++] = t[1] * f.scale;
      mat[this.mat.n++] = f.layer; mat[this.mat.n++] = f.kind; mat[this.mat.n++] = f.rough; mat[this.mat.n++] = f.metal;
      inst[this.inst.n++] = this.tint; inst[this.inst.n++] = 0; inst[this.inst.n++] = 0; inst[this.inst.n++] = this.light;
    }
    for (const i of triangles) this.into.push(first + i);
  }

  get triangles(): number { return (this.body.n + this.fine.n) / 3; }

  /** `userData` counts indices: up to the end of the house without thin things (`plain`), and with them (`near`). The copy for the shadow follows. Empties the sheet. */
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), plain = this.body.n, near = plain + this.fine.n, all = near + this.cast.n, index = this.pos.n / 3 < 65536 ? new Uint16Array(all) : new Uint32Array(all);
    index.set(this.body.used); index.set(this.fine.used, plain); index.set(this.cast.used, near);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.copy(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm.copy(), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.copy(), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.copy(), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.mat.copy(), 4));
    g.setAttribute('aInst', new THREE.BufferAttribute(this.inst.copy(), 4));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.userData.plain = plain; g.userData.near = near;
    g.computeBoundingSphere(); g.computeBoundingBox();
    this.clear();
    return g;
  }

  clear(): void { for (const s of [this.pos, this.nrm, this.uv, this.col, this.mat, this.inst, this.body, this.fine, this.cast]) s.n = 0; }
}

/** One wall seen from outside: u runs along it to the right, v up, d towards the viewer. */
export class Wall {
  readonly length: number;
  private readonly ex: number; private readonly ey: number;
  constructor(readonly sheet: HouseSheet, private readonly a: readonly number[], b: readonly number[]) {
    this.length = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1e-6;
    this.ex = (b[0]! - a[0]!) / this.length; this.ey = (b[1]! - a[1]!) / this.length;
  }
  point(u: number, v: number, d = 0): P3 { return [this.a[0]! + this.ex * u + this.ey * d, v, -(this.a[1]! + this.ey * u - this.ex * d)]; }
  /** A flat piece of the wall or of something in front of it. `upper`: its colour at the upper edge. */
  panel(u0: number, u1: number, v0: number, v1: number, d: number, m: Material, c: Colour = 1, upper: Colour = c): void {
    this.sheet.face([this.point(u0, v0, d), this.point(u1, v0, d), this.point(u1, v1, d), this.point(u0, v1, d)], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [this.ey, 0, this.ex], m, upper === c ? c : [c, c, upper, upper]);
  }
  back(u0: number, u1: number, v0: number, v1: number, d: number, m: Material, c: Colour): void {
    this.sheet.face([this.point(u1, v0, d), this.point(u0, v0, d), this.point(u0, v1, d), this.point(u1, v1, d)], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]], [-this.ey, 0, -this.ex], m, c);
  }
  top(u0: number, u1: number, v: number, d0: number, d1: number, m: Material, c: Colour = 1): void {
    this.sheet.face([this.point(u0, v, d1), this.point(u1, v, d1), this.point(u1, v, d0), this.point(u0, v, d0)], [[u0, d1], [u1, d1], [u1, d0], [u0, d0]], [0, 1, 0], m, c);
  }
  /** Something that stands out of the wall: front, upper side, both ends, and the lower side when it hangs over people. */
  block(u0: number, u1: number, v0: number, v1: number, d: number, m: Material, c: Colour = 1, under = false): void {
    this.post(u0, u1, v0, v1, d, m, c); this.top(u0, u1, v1, 0, d, m, c);
    if (under) this.sheet.face([this.point(u0, v0), this.point(u1, v0), this.point(u1, v0, d), this.point(u0, v0, d)], [[u0, 0], [u1, 0], [u1, d], [u0, d]], [0, -1, 0], m, 0.5);
  }
  /** A block whose upper side nobody sees, because a slab lies on it. */
  post(u0: number, u1: number, v0: number, v1: number, d: number, m: Material, c: Colour = 1): void {
    this.panel(u0, u1, v0, v1, d, m, c);
    const l: P3 = [-this.ex, 0, this.ey], r: P3 = [this.ex, 0, -this.ey], at: [number, number][] = [[0, v0], [d, v0], [d, v1], [0, v1]];
    this.sheet.face([this.point(u0, v0), this.point(u0, v0, d), this.point(u0, v1, d), this.point(u0, v1)], at, l, m, c);
    this.sheet.face([this.point(u1, v0, d), this.point(u1, v0), this.point(u1, v1), this.point(u1, v1, d)], at, r, m, c);
  }
}
