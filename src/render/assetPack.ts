import { assetUrl } from '../core/asset';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** One mesh inside a .bin: meshopt streams plus the ranges needed to undo quantisation. */
interface MeshEntry { bin: string; v: [number, number]; i: [number, number]; nv: number; ni: number; min: number[]; size: number[]; uvMin: number[]; uvSize: number[]; skin?: 1 }
/** Collider box in asset space: cx, cy (backwards positive), half width, half depth, top, vehicles only, bottom. */
export type ColliderRow = [number, number, number, number, number, number?, number?];
export interface CharacterEntry { clips: Record<string, { row: number; frames: number; fps: number; seconds: number; loop: boolean }>; bones: number; rows: number; boneNames: string[] }
export interface Manifest {
  meshes: Record<string, MeshEntry>;
  vehicles: Record<string, { empties: Record<string, [number, number, number]>; parts: Record<string, [number, number, number]> }>;
  characters: { base?: CharacterEntry; scale?: Record<string, number> };
  colliders: Record<string, ColliderRow[]>;
  empties: Record<string, [string, number, number, number][]>;
}

const STRIDE = 24, SKIN_STRIDE = 32;

/** Decodes compressed geometry on demand. Layout is defined by scripts/build_assets.mjs. */
export class AssetPack {
  private readonly bins = new Map<string, Uint8Array>();
  private readonly cache = new Map<string, THREE.BufferGeometry>();

  private constructor(readonly base: string, readonly manifest: Manifest) {}

  static async open(base: string, onProgress: (ratio: number) => void): Promise<AssetPack> {
    const manifest = (await (await fetchOk(`${base}manifest.json`)).json()) as Manifest;
    const pack = new AssetPack(base, manifest);
    const names = [...new Set(Object.values(manifest.meshes).map((m) => m.bin))];
    let done = 0;
    await Promise.all([MeshoptDecoder.ready, ...names.map(async (n) => {
      pack.bins.set(n, new Uint8Array(await (await fetchOk(`${base}${n}.bin`)).arrayBuffer()));
      onProgress(++done / names.length);
    })]);
    return pack;
  }

  has(name: string): boolean { return name in this.manifest.meshes; }
  names(prefix: string): string[] { return Object.keys(this.manifest.meshes).filter((n) => n.startsWith(prefix)); }

  geometry(name: string): THREE.BufferGeometry {
    const hit = this.cache.get(name);
    if (hit) return hit;
    const e = this.manifest.meshes[name];
    if (!e) throw new Error(`Mesh "${name}" is not in the asset pack`);
    const g = this.decode(e);
    g.name = name;
    this.cache.set(name, g);
    return g;
  }

  private decode(e: MeshEntry): THREE.BufferGeometry {
    const bin = this.bins.get(e.bin);
    if (!bin) throw new Error(`Bin "${e.bin}" is not loaded`);
    const stride = e.skin ? SKIN_STRIDE : STRIDE;
    const raw = new Uint8Array(e.nv * stride), idx = new Uint8Array(e.ni * 4);
    MeshoptDecoder.decodeVertexBuffer(raw, e.nv, stride, bin.subarray(e.v[0], e.v[0] + e.v[1]));
    MeshoptDecoder.decodeIndexBuffer(idx, e.ni, 4, bin.subarray(e.i[0], e.i[0] + e.i[1]));
    const view = new DataView(raw.buffer), n = e.nv;
    const pos = new Float32Array(n * 3), nrm = new Int8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * stride;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = e.min[k]! + (view.getUint16(o + k * 2, true) / 65535) * e.size[k]!; nrm[i * 4 + k] = view.getInt8(o + 8 + k); }
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = e.uvMin[k]! + (view.getUint16(o + 16 + k * 2, true) / 65535) * e.uvSize[k]!;
      for (let k = 0; k < 4; k++) { col[i * 4 + k] = raw[o + 12 + k]!; mat[i * 4 + k] = raw[o + 20 + k]!; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, false));
    if (e.skin) this.addSkin(g, raw, n, stride);
    const i32 = new Uint32Array(idx.buffer);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(i32) : i32, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }

  private addSkin(g: THREE.BufferGeometry, raw: Uint8Array, n: number, stride: number): void {
    const j = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { j[i * 4 + k] = raw[i * stride + 24 + k]!; w[i * 4 + k] = raw[i * stride + 28 + k]!; }
    g.setAttribute('aJoint', new THREE.BufferAttribute(j, 4, false));
    g.setAttribute('aWeight', new THREE.BufferAttribute(w, 4, true));
  }
}

export async function fetchOk(url: string): Promise<Response> {
  const r = await fetch(assetUrl(url));
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r;
}
