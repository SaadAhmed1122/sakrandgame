import * as THREE from 'three';
import { expect, test } from 'vitest';
import { thinLeaves } from '../../src/render/thinLeaves';

/** One trunk triangle, then cards: [height of the lower edge, height of the upper edge]. */
function tree(cards: [number, number][]): THREE.BufferGeometry {
  const pos = [0, 0, 0, 1, 0, 0, 0, 10, 0], mat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], index = [0, 1, 2];
  cards.forEach(([a, b], k) => {
    const v = 3 + k * 4; pos.push(0, a, 0, 1, a, 0, 1, b, 0, 0, b, 0);
    for (let i = 0; i < 4; i++) mat.push(0, 12, 0, 0);
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4));
  g.setIndex(index); g.computeBoundingBox(); return g;
}

test('a near tree keeps its trunk and every second card, whole', () => {
  const g = thinLeaves(tree([[4, 5], [4, 5], [5, 6], [6, 7]]), false);
  expect([...g.index!.array]).toEqual([0, 1, 2, 3, 4, 5, 3, 5, 6, 11, 12, 13, 11, 13, 14]);
});

test('a far tree keeps only the upright cards', () => {
  const g = thinLeaves(tree([[0, 10], [5, 5.1]]), true);
  expect([...g.index!.array]).toEqual([0, 1, 2, 3, 4, 5, 3, 5, 6]);
});
