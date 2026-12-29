import * as THREE from 'three';

/** Floats per instance: matrix, aInst, aAnim. */
const STRIDE = 24;

/**
 * One buffer for everything that moves. Each pool owns a fixed part of it, so a frame costs one buffer update instead of two or three
 * for every model: a phone with a Mali graphics chip copies a buffer that is still being drawn each time it is written.
 */
export class FrameInstances {
  readonly stride = STRIDE;
  readonly data: Float32Array;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private used = 0;

  constructor(private readonly capacity: number) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
  }

  /** Reserves room for `count` instances, adds the attributes to the geometry and returns the first float. */
  take(count: number, geometry: THREE.BufferGeometry): number {
    const from = this.used * STRIDE;
    this.used += count;
    if (this.used > this.capacity) throw new Error(`Room for ${this.capacity} moving things, ${this.used} asked for`);
    const view = (size: number, at: number): THREE.InterleavedBufferAttribute => new THREE.InterleavedBufferAttribute(this.buffer, size, from + at);
    geometry.setAttribute('instanceMatrix', view(16, 0));
    geometry.setAttribute('aInst', view(4, 16));
    geometry.setAttribute('aAnim', view(4, 20));
    return from;
  }

  /** Marks the part that a pool filled this frame. Three.js uploads all parts together before the first draw. */
  changed(from: number, count: number): void {
    this.buffer.addUpdateRange(from, count * STRIDE);
    this.buffer.needsUpdate = true;
  }
}
