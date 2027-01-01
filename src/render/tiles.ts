import * as THREE from 'three';

/** From a point to a square with this edge and the middle x, z. What stands on it is up to 8 metres high. */
export function distance(t: { x: number; z: number }, edge: number, at: THREE.Vector3): number {
  const half = edge / 2;
  return Math.hypot(Math.max(0, Math.abs(at.x - t.x) - half), Math.max(0, Math.abs(at.z - t.z) - half), Math.max(0, at.y - 8));
}

/** The square closest to the camera that is within reach and still missing. */
export function nearest<T extends { x: number; z: number }>(list: readonly T[], edge: number, at: THREE.Vector3, reach: number, missing: (t: T) => boolean): T | null {
  let best: T | null = null, d = reach;
  for (const t of list) { if (!missing(t)) continue; const e = distance(t, edge, at); if (e < d) { d = e; best = t; } }
  return best;
}

/** Everything in it stands at its place on the map already, so three.js need not compute places for it in every picture. */
export class FixedGroup extends THREE.Group {
  override updateMatrixWorld(force?: boolean): void { if (force) super.updateMatrixWorld(force); }
}

/** Metres the camera moves before a StillGroup chooses again. */
const STEP = 6;

/** Pieces of the map. Three.js visits every object of a scene for each picture, the hidden ones too, and there are hundreds, so this group holds only those near enough to be seen. */
export class StillGroup<T extends THREE.Object3D = THREE.Mesh<THREE.BufferGeometry>> extends FixedGroup {
  /** All pieces, also those that are hidden at the moment. */
  readonly all: T[] = [];
  private readonly last = new THREE.Vector3(1e9, 0, 0); private reach = 0;

  put(piece: T): void { piece.matrixAutoUpdate = false; this.add(piece); this.all.push(piece); }

  /** Keeps what is closer to the camera than `reach`. `far` measures the distance to a piece. */
  show(at: THREE.Vector3, reach: number, far: (piece: T, at: THREE.Vector3) => number): void {
    if (at.distanceToSquared(this.last) < STEP * STEP && Math.abs(reach - this.reach) < STEP) return;
    this.last.copy(at); this.reach = reach; this.children.length = 0;
    for (const p of this.all) if (far(p, at) < reach + STEP * 2) this.children.push(p);
    if (!this.children.length && this.all[0]) this.children.push(this.all[0]); // the game prepares the shaders of everything it finds in the scene
  }
}

/** To the surface of the sphere around a piece. */
export const toSphere = (p: THREE.Mesh<THREE.BufferGeometry> | THREE.LineSegments<THREE.BufferGeometry>, at: THREE.Vector3): number => { const s = p.geometry.boundingSphere!; return s.center.distanceTo(at) - s.radius; };

/** To the box around a piece. */
export const toBox = (p: THREE.Mesh<THREE.BufferGeometry>, at: THREE.Vector3): number => p.geometry.boundingBox!.distanceToPoint(at);
