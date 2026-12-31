import * as THREE from 'three';

const LEAF = 12; // kind of a leaf card, see materials.json

/**
 * A tree with fewer leaf cards, for phones: a crown is up to 128 cards one behind the other, and a single tree near the camera
 * cost the budget phone 2 ms a frame. Same corner points, shorter index. Near trees lose every second card, far ones the flat ones.
 */
export function thinLeaves(geo: THREE.BufferGeometry, far: boolean): THREE.BufferGeometry {
  const index = geo.index, mat = geo.getAttribute('aMat'), pos = geo.getAttribute('position');
  if (!index || !mat) return geo;
  const card = new Map<number, number>(), keep: number[] = [];
  let cards = 0;
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as const;
    if (Math.round(mat.getY(t[0])) !== LEAF) { keep.push(...t); continue; }
    const id = t.map((v) => card.get(v)).find((c) => c !== undefined) ?? cards++; // the two triangles of a card share corners
    for (const v of t) card.set(v, id);
    const y = t.map((v) => pos.getY(v));
    if (far ? Math.max(...y) - Math.min(...y) > 0.5 * (geo.boundingBox?.max.y ?? 1) : id % 2 === 0) keep.push(...t);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) out.setAttribute(name, a);
  out.setIndex(keep); out.boundingBox = geo.boundingBox; out.boundingSphere = geo.boundingSphere;
  return out;
}
