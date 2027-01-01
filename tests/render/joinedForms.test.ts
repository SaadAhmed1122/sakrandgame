import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { writeMatrix } from '../../src/render/instancePool';
import { JoinedForms, type Form } from '../../src/render/joinedForms';
import { FixedGroup, StillGroup, toSphere } from '../../src/render/tiles';

/** A box in the layout of the asset pack. */
function model(size: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size, size, size).translate(0, size / 2, 0.3), n = g.attributes.position!.count, bytes = (v: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Uint8Array(n * 4).fill(v), 4);
  const normal = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) normal[i * 4 + k] = g.attributes.normal!.array[i * 3 + k]! * 127;
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true)); g.setAttribute('aCol', bytes(200)); g.setAttribute('aMat', bytes(3));
  return g;
}
function form(geometry: THREE.BufferGeometry, places: [number, number, number, number][], more: Partial<Form>): Form {
  const mats = new Float32Array(places.length * 16), inst = new Float32Array(places.length * 3);
  places.forEach(([x, z, yaw, size], i) => { writeMatrix(mats, i * 16, x, 0, z, yaw, size); inst.set([i + 1, 0.5, 7], i * 3); });
  return { geometry, n: places.length, mats, inst, near: 20, far: 100, shrinks: false, lit: true, ...more };
}
const make = (...forms: Form[]): JoinedForms => { const j = new JoinedForms(() => new THREE.Material(), { tile: 50, casts: true }); for (const f of forms) j.add(f); return j; };
const meshes = (j: JoinedForms): THREE.Mesh<THREE.BufferGeometry>[] => j.group.children as THREE.Mesh<THREE.BufferGeometry>[];
const at = (x: number, z = 0, y = 2): THREE.Vector3 => new THREE.Vector3(x, y, z);

describe('simple forms joined by place', () => {
  it('puts every corner where a copy of the model would have it', () => {
    const g = model(2), f = form(g, [[10, 12, 0.7, 1.3]], {}), j = make(f); j.update(at(10, 12));
    const made = meshes(j)[0]!.geometry, m = new THREE.Matrix4().fromArray(f.mats), v = new THREE.Vector3(), w = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < g.attributes.position!.count; i++) {
      v.fromBufferAttribute(g.attributes.position!, i).applyMatrix4(m); w.fromBufferAttribute(made.attributes.position!, i); expect(v.distanceTo(w)).toBeLessThan(1e-4);
      v.fromBufferAttribute(g.attributes.normal!, i).applyMatrix3(turn).normalize(); w.fromBufferAttribute(made.attributes.normal!, i); expect(v.distanceTo(w)).toBeLessThan(0.02);
    }
    expect([...made.attributes.aInst!.array.slice(0, 4)]).toEqual([1, 1, 7, 0.5]); expect([...made.attributes.aSpot!.array.slice(0, 4)]).toEqual([10, 12, 20, 100]);
  });

  it('draws a square of many things with one call and only the corners of its own things', () => {
    const j = make(form(model(1), [[5, 5, 0, 1], [40, 30, 1, 1]], {}), form(model(3), [[20, 20, 2, 1]], { lit: false, shrinks: true })); j.update(at(0));
    expect(meshes(j)).toHaveLength(1);
    const g = meshes(j)[0]!.geometry, seen = new Set(g.index!.array); expect(g.index!.count).toBe(3 * 36); expect(seen.size).toBe(g.attributes.position!.count);
    expect(g.attributes.aInst!.array[2 * 24 * 4 + 3]).toBe(0); expect(g.attributes.aSpot!.array[2 * 24 * 4 + 3]).toBe(-100); // no light from a cart, and it ends sooner on a slow device
  });

  it('leaves small things out of a distant square, and the square when nothing in it can be seen', () => {
    const j = make(form(model(1), [[25, 25, 0, 1]], { far: 130 }), form(model(1), [[30, 25, 0, 1]], { far: 60 })), count = (x: number): number => { j.update(at(x, 25)); const m = meshes(j)[0]; return m?.visible ? m.geometry.drawRange.count : 0; };
    expect(count(25)).toBe(72); expect(count(50 + 90)).toBe(36); expect(count(50 + 150)).toBe(0);
  });

  it('is complete at once after a jump, builds ahead while moving, and gives back what lies behind', () => {
    const row = Array.from({ length: 60 }, (_, i): [number, number, number, number] => [i * 50 + 25, 25, 0, 1]), j = make(form(model(1), row, {}));
    j.update(at(1000, 25)); const around = (x: number): number => meshes(j).filter((m) => m.visible && Math.abs(m.geometry.boundingSphere!.center.x - x) < 125).length;
    expect(around(1000)).toBe(4);
    for (let x = 1000; x < 2000; x += 5) { j.update(at(x, 25)); for (const place of row) if (Math.abs(place[0] - x) < 95) expect(meshes(j).some((m) => m.visible && Math.abs(m.geometry.boundingSphere!.center.x - place[0]) < 1), `${place[0]} from ${x}`).toBe(true); }
    expect(meshes(j).length).toBeLessThan(12);
  });

  it('shows the same streets from a plane', () => { const j = make(form(model(1), [[25, 25, 0, 1]], {})); j.update(at(25, 25, 300)); expect(meshes(j)[0]!.visible).toBe(true); });
});

describe('pieces of the map', () => {
  it('holds only what is near, and finds the rest again', () => {
    const g = new StillGroup(), piece = (x: number): THREE.Mesh<THREE.BufferGeometry> => { const b = new THREE.BoxGeometry(1, 1, 1).translate(x, 0, 0); b.computeBoundingSphere(); return new THREE.Mesh(b); };
    for (let x = 0; x < 1000; x += 100) g.put(piece(x));
    g.show(at(0), 150, toSphere); expect(g.children.length).toBe(2); g.show(at(3), 150, toSphere); expect(g.children.length).toBe(2);
    g.show(at(500), 150, toSphere); expect(g.children.length).toBe(3); expect(g.all.length).toBe(10);
    g.show(at(500), 5000, toSphere); expect(g.children.length).toBe(10);
    g.show(at(9000), 150, toSphere); expect(g.children.length).toBe(1); // one stays, so that its shader is prepared before the game starts
  });

  it('does not compute places again, unless it is asked to', () => {
    const g = new FixedGroup(), o = new THREE.Object3D(); g.add(o); o.position.x = 5;
    g.updateMatrixWorld(); expect(o.matrixWorld.elements[12]).toBe(0); g.updateMatrixWorld(true); expect(o.matrixWorld.elements[12]).toBe(5);
  });
});
