import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hasStrands, splitStrands } from '../../src/render/strands';

/** Four separate triangles: skin, hair, cloth, hair. */
function person(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), kinds = [17, 18, 24, 18];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(kinds.flatMap((k) => [0, k, 0, 0, 0, k, 0, 0, 0, k, 0, 0])), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(Array.from({ length: 12 }, (_, i) => i)), 1));
  return g;
}

describe('splitStrands', () => {
  it('puts the hair behind everything solid and keeps every triangle', () => {
    const source = person(), g = splitStrands(source);
    expect([...g.index!.array]).toEqual([0, 1, 2, 6, 7, 8, 3, 4, 5, 9, 10, 11]);
    expect(g.groups).toEqual([{ start: 0, count: 6, materialIndex: 0 }, { start: 6, count: 6, materialIndex: 1 }]);
    expect([...source.index!.array]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('knows who has loose hair', () => {
    const bald = person();
    bald.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(48).fill(17), 4));
    expect(hasStrands(person())).toBe(true);
    expect(hasStrands(bald)).toBe(false);
  });

  it('refuses a model without materials', () => {
    expect(() => splitStrands(new THREE.BufferGeometry())).toThrow();
  });
});
