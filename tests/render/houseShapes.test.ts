import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { CityJson, HouseData } from '../../src/core/contracts';
import { FarSheet } from '../../src/render/houseFar';
import { addHouse, addYard } from '../../src/render/houseShapes';
import { HouseSheet } from '../../src/render/houseSheet';
import { housesOf } from '../../src/world/houses';

const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson, houses = housesOf(json);
const plain: HouseData = { pts: [[0, 0], [8, 0], [8, 6], [0, 6]], face: '1000', h: 3.7, floors: 1, style: 0, tint: 5 };
/** Every seventh house: enough of each kind, and quick. */
const SOME = 7;

/** Every triangle must face the way its normal says, or nobody sees it. */
function facing(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!;
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], u = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)], v = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    const cross = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    expect(cross[0]! * n.getX(a) + cross[1]! * n.getY(a) + cross[2]! * n.getZ(a), `triangle ${i / 3} is turned away`).toBeGreaterThan(0);
  }
}

describe('shapes of real houses', () => {
  it('walls look outwards and roofs up', () => {
    const s = new HouseSheet(); addHouse(s, plain, 1);
    const g = s.build(); facing(g);
    expect(g.boundingBox!.max.x).toBeLessThan(8.6); expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
    expect(s.triangles, 'the sheet is empty again').toBe(0);
  });

  it('cost little: a house takes far fewer triangles than one of the ten models', () => {
    const s = new HouseSheet(); let all = 0, body = 0, cast = 0, n = 0;
    for (let i = 0; i < houses.length; i += SOME, n++) {
      addHouse(s, houses.at(i), i);
      const g = s.build(), { plain: p, near } = g.userData as { plain: number; near: number };
      body += p / 3; all += near / 3; cast += (g.index!.count - near) / 3;
      for (const v of g.getAttribute('position').array) if (!Number.isFinite(v)) expect.fail(`a corner of house ${i} is not a number`);
    }
    expect(all / n).toBeLessThan(260); expect(body / n).toBeLessThan(150); expect(cast / n, 'what throws the shadow').toBeLessThan(25);
    json.yards!.forEach((w, i) => addYard(s, w, i));
    expect(s.triangles / json.yards!.length).toBeLessThan(90);
  });

  it('far away they keep their outline and cost next to nothing', () => {
    const s = new FarSheet(0, 0, false); s.house(plain, 1); s.endPart(); s.house({ ...plain, pts: plain.pts.map(([x, y]) => [x + 20, y]) }, 2); s.endPart();
    const far = s.build(new THREE.Material()), g = far.mesh.geometry; facing(g);
    expect(g.index!.count / 3).toBe(20);
    const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(far.mesh.matrix);
    expect(box.max.x).toBeCloseTo(28, 1); expect(box.max.y).toBeCloseTo(3.7, 1); expect(box.min.z).toBeCloseTo(-6, 1);
    far.hide(1); expect(g.drawRange.count / 3).toBe(10); expect(g.getAttribute('position').getX(g.index!.getX(0)) / 80).toBeCloseTo(20, 1);
    far.hide(3); expect(g.drawRange.count).toBe(0);
    far.hide(0); expect(g.drawRange.count / 3).toBe(20);
  });

  it('fit into the numbers of a distant tile', () => {
    let corners = 0;
    for (let i = 0; i < houses.length; i++) for (const [x, y] of houses.at(i).pts) {
      corners++;
      // The largest distant squares are 550 metres wide, and a house belongs to the square of its first corner.
      const mx = (Math.floor(houses.x(i) / 550) + 0.5) * 550, my = (Math.floor(houses.y(i) / 550) + 0.5) * 550;
      if (Math.abs(x - mx) * 80 > 32767 || Math.abs(y - my) * 80 > 32767) expect.fail(`house ${i} reaches too far`);
    }
    expect(corners / houses.length).toBeLessThan(7);
  });
});
