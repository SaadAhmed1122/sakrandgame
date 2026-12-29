import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { InstancePool } from '../../src/render/instancePool';

const matrix = (x: number): Float32Array => { const m = new Float32Array(16); m[12] = x; return m; };
const fill = (p: InstancePool, ids: number[]): void => { p.begin(); for (const i of ids) p.pushFixed(i, matrix(i * 10), 0, i, 0, 0, 0); p.endFixed(); };
const shown = (p: InstancePool): number[] => Array.from({ length: p.mesh.count }, (_, i) => (p.mesh.instanceMatrix.array as Float32Array)[i * 16 + 12]! / 10);

describe('lists of things that never move', () => {
  const make = (): InstancePool => new InstancePool(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 8);

  it('uploads nothing when the same things are visible', () => {
    const p = make(); fill(p, [1, 2, 3]);
    const { version } = p.mesh.instanceMatrix, ranges = p.mesh.instanceMatrix.updateRanges.length;
    fill(p, [1, 2, 3]); fill(p, [1, 2]);
    expect(p.mesh.instanceMatrix.version).toBe(version); expect(p.mesh.instanceMatrix.updateRanges.length).toBe(ranges);
  });
  it('uploads from the first change on and always shows the right things', () => {
    const p = make(); fill(p, [1, 2, 3]); p.mesh.instanceMatrix.clearUpdateRanges();
    fill(p, [1, 4, 3]);
    expect(p.mesh.instanceMatrix.updateRanges).toEqual([{ start: 16, count: 32 }]);
    for (const ids of [[1, 4], [1, 4, 3], [5], [5, 4, 3, 2], []]) { fill(p, ids); expect(shown(p)).toEqual(ids); }
  });
  it('drops what does not fit', () => { const p = make(); fill(p, Array.from({ length: 12 }, (_, i) => i)); expect(p.mesh.count).toBe(8); });
});
