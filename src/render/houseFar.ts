import * as THREE from 'three';
import type { HouseData, YardWall } from '../core/contracts';
import { chance, yardPieces } from '../world/houses';
import { farColour, farRoof, looksOf, ROOF, ROOM_HEIGHT, roofThings } from './houseLooks';
import { flatRoof, yardLook } from './houseShapes';

/** Whole numbers per metre. They reach 400 metres from the middle of a tile. */
const UNIT = 80;
/** Seed of a wall without windows, see the shader in farCity.ts. Other seeds are smaller. */
const BLIND = 98;
type Rgb = readonly [number, number, number];

/** Houses far away: their true outlines in 20 bytes per corner, painted like the walls nearby. The shader adds windows and stains. */
export class FarSheet {
  private pos: number[] = []; private nrm: number[] = []; private at: number[] = []; private wall: number[] = []; private index: number[] = [];
  /** Indices up to the end of each part of the tile. */
  private ends: number[] = [];

  /** x and z: middle of the tile. `roofs`: with the rooms on them. */
  constructor(private readonly x: number, private readonly z: number, private readonly roofs: boolean) {}

  private corner(x: number, y: number, up: number, along: number, tall: number, nx: number, ny: number, nz: number, c: Rgb, seed: number): void {
    this.pos.push((x - this.x) * UNIT, up * UNIT, (-y - this.z) * UNIT, 0); this.nrm.push(nx * 127, ny * 127, nz * 127, 0); this.at.push(along * UNIT, tall * UNIT);
    for (const v of c) this.wall.push(255 * Math.sqrt(Math.min(1, v)));
    this.wall.push(seed);
  }

  private side(a: readonly number[], b: readonly number[], v0: number, v1: number, c: Rgb, seed: number): void {
    const L = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1e-6, nx = (b[1]! - a[1]!) / L, nz = (b[0]! - a[0]!) / L, k = this.pos.length / 4;
    for (const [p, u, v] of [[a, 0, v0], [b, L, v0], [b, L, v1], [a, 0, v1]] as const) this.corner(p[0]!, p[1]!, v, u, v1, nx, 0, nz, c, seed);
    this.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  private lid(p: readonly (readonly [number, number])[], up: number, c: Rgb): void {
    const k = this.pos.length / 4;
    for (const q of p) this.corner(q[0], q[1], up, 0, up, 0, 1, 0, c, BLIND);
    for (const i of flatRoof(p)) this.index.push(k + i);
  }

  house(h: HouseData, i: number): void {
    const { front, rear, dust } = looksOf(h, i), seed = Math.floor(chance(i, 40) * BLIND), street = farColour(front, h.tint), back = farColour(rear, h.tint), { pts } = h;
    pts.forEach((a, k) => { const f = h.face[k]; if (f !== '3') this.side(a, pts[(k + 1) % pts.length]!, 0, h.h, f === '1' ? street : back, f === '0' ? BLIND : seed); });
    this.lid(pts, h.h, farRoof(dust));
    const room = this.roofs ? roofThings(h, i).room : null, top = h.h - ROOF + ROOM_HEIGHT;
    if (room) { room.forEach((a, k) => this.side(a, room[(k + 1) % 4]!, h.h, top, back, BLIND)); this.lid(room, top, farRoof(dust)); }
  }

  yard(w: YardWall, i: number): void {
    const [x0, y0, x1, y1, h, , tint] = w, L = Math.hypot(x1 - x0, y1 - y0) || 1, ex = (x1 - x0) / L, ey = (y1 - y0) / L, c = farColour({ m: yardLook(i), c: [0.85, 0.85, 0.85] }, tint);
    for (const [u, v] of yardPieces(w)) { const a = [x0 + ex * u, y0 + ey * u], b = [x0 + ex * v, y0 + ey * v]; this.side(a, b, 0, h, c, BLIND); this.side(b, a, 0, h, c, BLIND); }
  }

  endPart(): void { this.ends.push(this.index.length); }

  build(material: THREE.Material): FarMesh {
    const g = new THREE.BufferGeometry(), index = this.pos.length / 4 < 65536 ? Uint16Array.from(this.index) : Uint32Array.from(this.index);
    g.setAttribute('position', new THREE.BufferAttribute(Int16Array.from(this.pos), 4)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.nrm), 4, true));
    g.setAttribute('aAt', new THREE.BufferAttribute(Int16Array.from(this.at), 2)); g.setAttribute('aWall', new THREE.BufferAttribute(Uint8Array.from(this.wall), 4, true));
    g.setIndex(new THREE.BufferAttribute(index.slice(), 1)); g.computeBoundingSphere();
    return new FarMesh(g, material, index, this.ends, this.x, this.z);
  }
}

/** A tile of distant houses. Parts of it disappear where the detailed houses stand. */
export class FarMesh {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry>;
  private hidden = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly full: Uint16Array | Uint32Array, private readonly ends: readonly number[], x: number, z: number) {
    const m = (this.mesh = new THREE.Mesh(geometry, material));
    m.matrixAutoUpdate = false; m.matrix.makeScale(1 / UNIT, 1 / UNIT, 1 / UNIT).setPosition(x, 0, z); m.updateMatrixWorld(true);
  }

  /** One bit for every part that is not drawn. */
  hide(bits: number): void {
    if (bits === this.hidden) return;
    this.hidden = bits;
    const index = this.mesh.geometry.index!; let n = 0, from = 0;
    this.ends.forEach((end, i) => { if (!(bits & (1 << i))) { index.array.set(this.full.subarray(from, end), n); n += end - from; } from = end; });
    index.needsUpdate = true; this.mesh.geometry.setDrawRange(0, n);
  }
}
