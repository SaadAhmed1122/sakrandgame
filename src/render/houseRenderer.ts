import * as THREE from 'three';
import type { CityJson, HouseData, Quality, YardWall } from '../core/contracts';
import { QUALITY, SHADOW_LAYER } from '../data/quality';
import { housesOf, solidParts, type HouseList } from '../world/houses';
import type { ContactShadows } from './contactShadows';
import { farMaterial } from './farCity';
import { FarSheet, type FarMesh } from './houseFar';
import { addHouse, addYard } from './houseShapes';
import { HouseSheet } from './houseSheet';
import type { Materials } from './materials';
import { distance, FixedGroup, nearest } from './tiles';

/** How many squares of houses lie along the edge of a square of distant houses. */
const WIDE = 5;
/** Metres around the camera where walls darken the ground, and how far that reaches. */
const CONTACT = 30, SOFT = 1.1;
/** Metres a house reaches beyond its square, which is that of its first corner. */
const LONG = 25;
/** Metres: how far the camera moves before tiles are chosen again, and the distance that counts as a jump to another place. */
const MOVE = 4, JUMP = 60;
/** Metres beyond the range where a tile is made ready, and where it is given back. */
const AHEAD = 30, BEHIND = 75;
/** Milliseconds per frame for building houses, and after a jump. */
const SLICE = 1.2, RUSH = 12;
/** Distant houses between two looks at the clock. */
const HANDFUL = 12;

interface Foot { x: number; z: number; hw: number; hd: number; yaw: number }
interface Near { x: number; z: number; houses: number[]; yards: number[]; feet: Foot[]; mesh: THREE.Mesh<THREE.BufferGeometry> | null; bit: number; far: Far }
interface Far { x: number; z: number; parts: (Near | undefined)[]; made: FarMesh | null }

/** Houses with their real outlines. They differ from each other, so they are joined by place instead of being drawn as copies of a model. Detailed ones exist only around the camera and are built bit by bit while it moves. */
export class HouseRenderer {
  readonly group = new FixedGroup();
  readonly distant = new FixedGroup();
  private readonly near: Near[] = [];
  private readonly far: Far[] = [];
  private readonly houses: HouseList;
  private readonly yards: readonly YardWall[];
  private readonly sheet = new HouseSheet();
  private readonly solid: THREE.Material; private readonly pale: THREE.Material;
  /** Edge of a square of houses. */
  private readonly tile: number;
  private readonly range: number; private readonly reach: number; private readonly full: number; private readonly roofs: boolean;
  private readonly last = new THREE.Vector3(1e9, 0, 0);
  private job: Generator<undefined> | null = null;
  private rush = true;
  /** Everything in reach is built. */
  private ready = false;

  constructor(materials: Materials, json: CityJson, quality: Quality) {
    const { lod0, lod1, far, roofs, houseTile } = QUALITY[quality].city;
    this.tile = houseTile; this.range = lod1 * 0.5; this.reach = far; this.full = lod0 * 0.7; this.roofs = roofs;
    this.houses = housesOf(json); this.yards = json.yards ?? [];
    this.solid = materials.uber(['LITFRONT']); this.pale = farMaterial(materials.env, null);
    const tiles = new Map<string, Near>(), wide = new Map<string, Far>();
    for (let i = 0; i < this.houses.length; i++) this.tileAt(tiles, wide, this.houses.x(i), this.houses.y(i)).houses.push(i);
    this.yards.forEach((w, i) => this.tileAt(tiles, wide, w[0], w[1]).yards.push(i));
  }

  private tileAt(tiles: Map<string, Near>, wide: Map<string, Far>, x: number, y: number): Near {
    const size = this.tile, i = Math.floor(x / size), j = Math.floor(-y / size), key = `${i},${j}`; let t = tiles.get(key);
    if (t) return t;
    const a = Math.floor(i / WIDE), b = Math.floor(j / WIDE), bit = i - a * WIDE + (j - b) * WIDE; let f = wide.get(`${a},${b}`);
    if (!f) { f = { x: (a + 0.5) * size * WIDE, z: (b + 0.5) * size * WIDE, parts: [], made: null }; wide.set(`${a},${b}`, f); this.far.push(f); }
    t = { x: (i + 0.5) * size, z: (j + 0.5) * size, houses: [], yards: [], feet: [], mesh: null, bit, far: f };
    f.parts[bit] = t; tiles.set(key, t); this.near.push(t);
    return t;
  }

  /** Call once per frame. Costs next to nothing while the camera stays where it is and everything is built. */
  update(at: THREE.Vector3): void {
    const moved = at.distanceTo(this.last);
    if (moved > JUMP) { this.rush = true; this.job = null; this.sheet.clear(); }
    if (moved > MOVE) { this.ready = false; this.last.copy(at); this.giveBack(); this.choose(); }
    if (!this.ready && this.work()) this.choose();
  }

  /** Builds for a moment. True when a tile is finished. */
  private work(): boolean {
    const end = performance.now() + (this.rush ? RUSH : SLICE); let made = false;
    do {
      this.job ??= this.next();
      if (!this.job) { this.rush = false; this.ready = true; break; }
      if (this.job.next().done) { this.job = null; made = true; if (!this.rush) break; } // one new tile per frame goes to the graphics card
    } while (this.rush && this.holes() || performance.now() < end);
    return made;
  }

  /** After a jump nothing may be missing, not even for a moment. */
  private holes(): boolean { return this.far.some((f) => !f.made && distance(f, this.tile * WIDE, this.last) < this.reach); }

  private next(): Generator<undefined> | null {
    const f = nearest(this.far, this.tile * WIDE, this.last, this.reach + AHEAD, (t) => !t.made);
    if (f) return this.buildFar(f);
    const n = nearest(this.near, this.tile, this.last, this.range + AHEAD, (t) => !t.mesh);
    return n ? this.buildNear(n) : null;
  }

  private *buildFar(t: Far): Generator<undefined> {
    const s = new FarSheet(t.x, t.z, this.roofs); let n = 0;
    for (let k = 0; k < WIDE * WIDE; k++) {
      for (const i of t.parts[k]?.houses ?? []) { s.house(this.houses.at(i), i); if (++n % HANDFUL === 0) yield; }
      for (const i of t.parts[k]?.yards ?? []) s.yard(this.yards[i]!, i);
      s.endPart();
    }
    t.made = s.build(this.pale); this.distant.add(t.made.mesh);
  }

  private *buildNear(t: Near): Generator<undefined> {
    const feet: Foot[] = [];
    for (const i of t.houses) { const h = this.houses.at(i); addHouse(this.sheet, h, i); feet.push(...footOf(h)); yield; }
    for (const i of t.yards) addYard(this.sheet, this.yards[i]!, i);
    yield;
    const g = this.sheet.build(), mesh = new THREE.Mesh(g, this.solid), from = g.userData.near as number, range = g.drawRange; let start = 0, count = 0;
    // The plain copy throws the shadows.
    mesh.onBeforeShadow = () => { start = range.start; count = range.count; range.start = from; range.count = Infinity; };
    mesh.onAfterShadow = () => { range.start = start; range.count = count; };
    mesh.receiveShadow = mesh.castShadow = true; mesh.layers.enable(SHADOW_LAYER); mesh.matrixAutoUpdate = false;
    t.feet = feet; t.mesh = mesh; this.group.add(mesh);
  }

  /** Detailed houses nearby, without thin things a little farther away, the light form beyond. */
  private choose(): void {
    for (const f of this.far) { if (f.made) f.made.mesh.visible = distance(f, this.tile * WIDE, this.last) < this.reach; }
    for (const t of this.near) {
      if (!t.mesh) continue;
      const d = distance(t, this.tile, this.last), g = t.mesh.geometry;
      t.mesh.visible = d < this.range; g.setDrawRange(0, (d < this.full ? g.userData.near : g.userData.plain) as number);
    }
    // Distant squares are large. Their parts beyond the haze are left out too.
    for (const f of this.far) { if (!f.made) continue; let bits = 0; for (const t of f.parts) if (t && (t.mesh?.visible || distance(t, this.tile, this.last) > this.reach)) bits |= 1 << t.bit; f.made.hide(bits); }
  }

  private giveBack(): void {
    for (const t of this.near) if (t.mesh && distance(t, this.tile, this.last) > this.range + BEHIND) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh = null; t.feet = []; }
    for (const f of this.far) if (f.made && distance(f, this.tile * WIDE, this.last) > this.reach + BEHIND * WIDE) { this.distant.remove(f.made.mesh); f.made.mesh.geometry.dispose(); f.made = null; }
  }

  /** Soft dark borders where the walls meet the ground. */
  addContact(out: ContactShadows, x: number, z: number): void {
    const reach = this.tile / 2 + CONTACT + LONG;
    for (const t of this.near) {
      if (!t.mesh || Math.abs(t.x - x) > reach || Math.abs(t.z - z) > reach) continue;
      for (const f of t.feet) if (Math.abs(f.x - x) < CONTACT && Math.abs(f.z - z) < CONTACT) out.add(f.x, 0, f.z, f.yaw, f.hw, f.hd, SOFT, 0.5);
    }
  }
}

/** Slanted walls need many small collision boxes, but their shadow on the ground is one. All parts of a house are turned alike. */
function footOf(h: HouseData): Foot[] {
  const parts = solidParts(h.pts), yaw = parts[0]![4], c = Math.cos(yaw), s = Math.sin(yaw);
  if (parts.length <= 3) return parts.map(([x, y, hw, hd]) => ({ x, z: -y, hw, hd, yaw }));
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, y, hw, hd] of parts) { const u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u - hw); u1 = Math.max(u1, u + hw); v0 = Math.min(v0, v - hd); v1 = Math.max(v1, v + hd); }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
  return [{ x: u * c - v * s, z: -(u * s + v * c), hw: ((u1 - u0) / 2) * 0.94, hd: ((v1 - v0) / 2) * 0.94, yaw }];
}
