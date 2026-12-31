import * as THREE from 'three';
import type { CityJson } from '../core/contracts';

const TILE = 256;

/** Sagging power lines between utility poles, in distance-culled tiles. */
export function createWires(json: CityJson): THREE.Group {
  const tiles = new Map<string, number[]>(), group = new THREE.Group();
  for (const chain of json.wires) for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1]!, b = chain[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const key = `${Math.floor(a[0] / TILE)},${Math.floor(a[1] / TILE)}`, out = tiles.get(key) ?? []; tiles.set(key, out);
    for (const o of [-0.9, 0, 0.9]) {
      const sag = Math.min(1.1, l * 0.022) * (1 + o * 0.12), pt = (t: number): number[] => [a[0] + dx * t + nx * o, 7.6 - 4 * sag * t * (1 - t), -(a[1] + dy * t + ny * o)];
      for (let k = 0; k < 5; k++) out.push(...pt(k / 5), ...pt((k + 1) / 5));
    }
  }
  const material = new THREE.LineBasicMaterial({ color: 0x1b1917 });
  for (const pos of tiles.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    const line = new THREE.LineSegments(g, material); line.matrixAutoUpdate = false; group.add(line);
  }
  return group;
}

export function cullByDistance(group: THREE.Group, at: THREE.Vector3, reach: number): void {
  for (const c of group.children) { const s = (c as THREE.LineSegments).geometry.boundingSphere!; c.visible = s.center.distanceTo(at) - s.radius < reach; }
}
