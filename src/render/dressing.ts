import * as THREE from 'three';
import type { CityJson } from '../core/contracts';
import { StillGroup } from './tiles';

const TILE = 256;

type Wires = THREE.LineSegments<THREE.BufferGeometry>;

/** Sagging power lines between utility poles, in tiles of which only the near ones are drawn. */
export function createWires(json: CityJson): StillGroup<Wires> {
  const tiles = new Map<string, number[]>(), group = new StillGroup<Wires>();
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
    group.put(new THREE.LineSegments(g, material));
  }
  return group;
}
