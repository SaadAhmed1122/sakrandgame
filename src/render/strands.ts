import * as THREE from 'three';

/** Kind of the material M_PersonHair in materials.json: cut out by the alpha of its picture. */
const HAIR = 18;

/** Has this person loose hair at all? Not under a turban or a scarf. */
export function hasStrands(g: THREE.BufferGeometry): boolean {
  const kinds = g.getAttribute('aMat');
  for (let i = 0; i < (kinds?.count ?? 0); i++) if (Math.round(kinds!.getY(i)) === HAIR) return true;
  return false;
}

/**
 * A person with real hair as two parts of one geometry: first everything solid, then the strands.
 * Cutting out is slow on phones, so only the strands may use the material that does it (measured: 48 against 59 frames per second).
 */
export function splitStrands(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const from = source.index, kinds = source.getAttribute('aMat');
  if (!from || !kinds) throw new Error(`"${source.name}" has no index or no materials`);
  const g = new THREE.BufferGeometry(), index = from.array.slice() as typeof from.array;
  g.name = source.name;
  for (const [k, a] of Object.entries(source.attributes)) g.setAttribute(k, a);
  let at = 0;
  for (const hair of [false, true]) {
    const start = at;
    for (let i = 0; i < from.count; i += 3) {
      if ((Math.round(kinds.getY(from.getX(i))) === HAIR) !== hair) continue;
      for (let k = 0; k < 3; k++) index[at++] = from.getX(i + k);
    }
    g.addGroup(start, at - start, hair ? 1 : 0);
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
