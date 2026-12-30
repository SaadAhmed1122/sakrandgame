import * as THREE from 'three';
import type { FrameInstances } from './frameInstances';

/** An InstancedMesh refilled every frame: begin(), push(), end(). */
export class InstancePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: Float32Array;
  private readonly inst: Float32Array;
  private readonly instAttr: THREE.InstancedBufferAttribute | null = null;
  /** Where matrix and aInst of the first instance are, and how far apart instances lie. */
  private readonly at: number = 0; private readonly step: number = 16; private readonly instAt: number = 0; private readonly instStep: number = 4;
  count = 0;
  private ids: Int32Array | null = null; private from = Infinity;

  /** `shared`: for things that move every frame. Without it the pool has buffers of its own, for lists that seldom change. */
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], readonly capacity: number, private readonly shared: FrameInstances | null = null) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
    g.setIndex(geometry.index); g.groups = geometry.groups;
    if (shared) {
      this.at = shared.take(capacity, g); this.instAt = this.at + 16; this.step = this.instStep = shared.stride;
      this.mat = this.inst = shared.data;
      this.mesh = new THREE.InstancedMesh(g, material, 1); // its own matrix stays unused: the geometry carries the shared one
    } else {
      this.inst = new Float32Array(capacity * 4);
      this.instAttr = new THREE.InstancedBufferAttribute(this.inst, 4);
      this.instAttr.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aInst', this.instAttr);
      this.mesh = new THREE.InstancedMesh(g, material, capacity);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mat = this.mesh.instanceMatrix.array as Float32Array;
    }
    this.mesh.frustumCulled = false; // callers cull each instance
    this.mesh.matrixAutoUpdate = false;
    this.mesh.count = 0; this.mesh.visible = false;
  }

  begin(): void { this.count = 0; }

  /** Copies one 16-float matrix from src at offset. Extra instances beyond capacity are dropped. */
  push(src: ArrayLike<number>, offset: number, a: number, b: number, c: number, d: number): void {
    if (this.count >= this.capacity) return;
    const o = this.at + this.count * this.step, m = this.mat;
    for (let k = 0; k < 16; k++) m[o + k] = src[offset + k]!;
    const i = this.instAt + this.count * this.instStep;
    this.inst[i] = a; this.inst[i + 1] = b; this.inst[i + 2] = c; this.inst[i + 3] = d;
    this.count++;
  }

  /** Which two rows of the bone texture the instance pushed last shows, the mix of the two, and how far the upper body bends up. */
  pose(rowA: number, rowB: number, mix: number, bend = 0): void {
    const o = this.instAt + (this.count - 1) * this.instStep + 4;
    this.inst[o] = rowA; this.inst[o + 1] = rowB; this.inst[o + 2] = mix; this.inst[o + 3] = bend;
  }

  end(): void {
    const im = this.mesh.instanceMatrix;
    this.mesh.count = this.count; this.mesh.visible = this.count > 0;
    if (!this.count) return;
    if (this.shared) { this.shared.changed(this.at, this.count); return; }
    im.clearUpdateRanges(); im.addUpdateRange(0, this.count * 16); im.needsUpdate = true;
    const inst = this.instAttr!;
    inst.clearUpdateRanges(); inst.addUpdateRange(0, this.count * 4); inst.needsUpdate = true;
  }

  /**
   * For things that never move: `id` names the instance, and a slot that already holds it is left alone. Finish with endFixed().
   * Rewriting unchanged lists every frame halved the frame rate on phones with a Mali graphics chip.
   */
  pushFixed(id: number, src: ArrayLike<number>, offset: number, a: number, b: number, c: number, d: number): void {
    if (this.shared) throw new Error('Things that never move need a pool of their own');
    this.ids ??= new Int32Array(this.capacity).fill(-1);
    const n = this.count;
    if (n >= this.capacity) return;
    if (this.ids[n] === id) { this.count++; return; }
    this.ids[n] = id;
    if (n < this.from) this.from = n;
    this.push(src, offset, a, b, c, d);
  }

  /** Uploads from the first changed slot on. Three.js clears the ranges after the upload, so none is lost when a frame is not drawn. */
  endFixed(): void {
    const im = this.mesh.instanceMatrix, n = this.count - this.from;
    this.mesh.count = this.count; this.mesh.visible = this.count > 0;
    if (n > 0) {
      im.addUpdateRange(this.from * 16, n * 16); im.needsUpdate = true;
      this.instAttr!.addUpdateRange(this.from * 4, n * 4); this.instAttr!.needsUpdate = true;
    }
    this.from = Infinity;
  }

  dispose(): void { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

/** Writes a yaw-rotated, uniformly scaled transform in column-major order. */
export function writeMatrix(out: Float32Array, o: number, x: number, y: number, z: number, yaw: number, s: number): void {
  const c = Math.cos(yaw) * s, n = Math.sin(yaw) * s;
  out[o] = c; out[o + 1] = 0; out[o + 2] = -n; out[o + 3] = 0;
  out[o + 4] = 0; out[o + 5] = s; out[o + 6] = 0; out[o + 7] = 0;
  out[o + 8] = n; out[o + 9] = 0; out[o + 10] = c; out[o + 11] = 0;
  out[o + 12] = x; out[o + 13] = y; out[o + 14] = z; out[o + 15] = 1;
}
