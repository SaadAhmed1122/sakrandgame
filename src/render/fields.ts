import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';
import type { AssetPack } from './assetPack';
import { InstancePool, writeMatrix } from './instancePool';
import type { EnvUniforms, Materials } from './materials';
import { FixedGroup, StillGroup, toSphere } from './tiles';

type Crop = CityJson['fields'][number]['crop'];
const LOOK: Record<Crop, { h: number; color: number; mesh: string; step: number }> = {
  sugarcane: { h: 2.5, color: 0x76804a, mesh: 'CROP_Sugarcane', step: 2 },
  cotton: { h: 0.95, color: 0x6c7350, mesh: 'CROP_Cotton', step: 2 },
  wheat: { h: 0.8, color: 0xb39a4c, mesh: 'CROP_Wheat', step: 2 },
  banana: { h: 3, color: 0x6a7d49, mesh: 'TREE_Banana', step: 3.4 },
  forest: { h: 5, color: 0x5e6744, mesh: 'TREE_Acacia', step: 9 },
};
const TILE = 1024;
/** In a battle the tall cane is cut to this share: nobody could see anything in it, and computer players do not know that it hides. */
const CUT = 0.36;

/** Clumps of crops around the camera, blocks of crop colour beyond. */
export class Fields {
  readonly group = new FixedGroup();
  private readonly slabs = new StillGroup();
  private readonly pools = new Map<Crop, InstancePool>();
  private readonly grid = new Map<string, CityJson['fields']>();
  private readonly at = new THREE.Vector2(1e9, 0);
  private readonly m = new Float32Array(16);
  private readonly cane = { value: 1 };

  constructor(pack: AssetPack, materials: Materials, json: CityJson, private readonly quality: Quality) {
    const leaf = materials.uber(['FOLIAGE']);
    for (const f of json.fields) {
      const b = bounds(f.poly);
      for (let i = Math.floor(b.x0 / 128); i <= Math.floor(b.x1 / 128); i++) for (let j = Math.floor(b.y0 / 128); j <= Math.floor(b.y1 / 128); j++) {
        const k = `${i},${j}`, l = this.grid.get(k); if (l) l.push(f); else this.grid.set(k, [f]);
      }
    }
    for (const crop of Object.keys(LOOK) as Crop[]) {
      if (!pack.has(LOOK[crop].mesh)) { console.warn(`No model for ${LOOK[crop].mesh}`); continue; }
      const p = new InstancePool(pack.geometry(LOOK[crop].mesh), leaf, QUALITY[quality].crops.cap);
      p.mesh.receiveShadow = true; this.pools.set(crop, p); this.group.add(p.mesh);
    }
    this.buildSlabs(json, materials.env);
  }

  setCut(on: boolean): void {
    const v = on ? CUT : 1;
    if (this.cane.value !== v) { this.cane.value = v; this.at.set(1e9, 0); }
  }

  /** `haze`: what is farther away is hidden by it. Crops are low, so they never stand out against the sky there. */
  update(at: THREE.Vector3, haze: number): void {
    const { x, z } = at;
    this.slabs.show(at, haze, toSphere);
    if (Math.hypot(x - this.at.x, z - this.at.y) < 4) return;
    this.at.set(x, z);
    const r = QUALITY[this.quality].crops.reach, y = -z, seen = new Set<unknown>();
    for (const p of this.pools.values()) p.begin();
    for (let i = Math.floor((x - r) / 128); i <= Math.floor((x + r) / 128); i++) for (let j = Math.floor((y - r) / 128); j <= Math.floor((y + r) / 128); j++) {
      for (const f of this.grid.get(`${i},${j}`) ?? []) { if (!seen.has(f)) { seen.add(f); this.plant(f, x, y, r); } }
    }
    for (const p of this.pools.values()) p.end();
  }

  private plant(f: CityJson['fields'][number], x: number, y: number, r: number): void {
    const pool = this.pools.get(f.crop), s = LOOK[f.crop].step;
    if (!pool) return;
    const b = bounds(f.poly);
    for (let gx = Math.ceil(Math.max(b.x0, x - r) / s); gx * s < Math.min(b.x1, x + r); gx++) for (let gy = Math.ceil(Math.max(b.y0, y - r) / s); gy * s < Math.min(b.y1, y + r); gy++) {
      const h = hash(gx, gy), px = gx * s + (h - 0.5) * s * 0.5, py = gy * s + (hash(gy, gx) - 0.5) * s * 0.4;
      if ((px - x) ** 2 + (py - y) ** 2 > r * r || !inside(f.poly, px, py)) continue;
      writeMatrix(this.m, 0, px, 0, -py, h * 6.28, 0.85 + h * 0.35);
      if (f.crop === 'sugarcane') this.m[5] = this.m[5]! * this.cane.value;
      pool.push(this.m, 0, h * 60, 0, 0, 0);
    }
  }

  private buildSlabs(json: CityJson, env: EnvUniforms): void {
    const tiles = new Map<string, { pos: number[]; col: number[]; top: number[]; cane: number[] }>(), c = new THREE.Color();
    for (const f of json.fields) {
      const p = f.poly, key = `${Math.floor(p[0]![0] / TILE)},${Math.floor(p[0]![1] / TILE)}`, { h, color } = LOOK[f.crop];
      const t = tiles.get(key) ?? { pos: [], col: [], top: [], cane: [] }; tiles.set(key, t);
      const push = (v: number[][], shade: number): void => { c.set(color).multiplyScalar(shade); for (const q of v) { t.pos.push(q[0]!, q[2]!, -q[1]!); t.col.push(c.r, c.g, c.b); t.top.push(q[2]! / h); t.cane.push(f.crop === 'sugarcane' ? 1 : 0); } };
      const tris = THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), []);
      for (const [a, b, d] of tris as [number, number, number][]) push([a, b, d].map((i) => [p[i]![0], p[i]![1], h]), 1);
      p.forEach((a, i) => { const b = p[(i + 1) % p.length]!; push([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], h], [a[0], a[1], 0], [b[0], b[1], h], [a[0], a[1], h]], 0.6); });
    }
    const material = slabMaterial(env, QUALITY[this.quality].crops.reach, this.cane);
    for (const t of tiles.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
      g.setAttribute('aTop', new THREE.Float32BufferAttribute(t.top, 1));
      g.setAttribute('aCane', new THREE.Float32BufferAttribute(t.cane, 1));
      g.computeVertexNormals();
      g.computeBoundingSphere(); this.slabs.put(new THREE.Mesh(g, material));
    }
    this.group.add(this.slabs);
  }
}

/** Crop blocks fade out where real plants stand, with noise so the border is not a circle. */
function slabMaterial(env: EnvUniforms, near: number, cane: THREE.IUniform<number>): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, env, { uCane: cane });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTop, aCane; uniform float uCane; varying float vTop; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= mix(1., uCane, aCane);\nvP = position; vTop = aTop;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vP; varying float vTop; float h2(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float dd = distance(vP.xz, cameraPosition.xz), hh = h2(vP.xz * 1.5) * .6 + h2(vP.xz * 5. + vP.y * 7.) * .4;
if (dd < ${near.toFixed(1)} - 5. + hh * 5. && cameraPosition.y < 40.) discard;
float stalk = h2(vec2((vP.x + vP.z) * 5., (vP.x - vP.z) * 5.)), clump = h2(vP.xz * .8);
if (vTop < .999) { // a side: uneven tips, stalks, light falling in from above
	if (vTop > .72 + stalk * .2 + clump * .1) discard;
	diffuseColor.rgb *= (.55 + 1.15 * vTop) * (.72 + stalk * .6);
}
diffuseColor.rgb *= mix(1., .7 + hh * .55, smoothstep(260., 40., dd));`);
  };
  return m;
}

function bounds(p: [number, number][]): { x0: number; x1: number; y0: number; y1: number } {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const [x, y] of p) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
  return b;
}
function inside(p: [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
const hash = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
