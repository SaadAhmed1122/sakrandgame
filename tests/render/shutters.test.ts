import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { CityJson } from '../../src/core/contracts';
import type { AssetPack } from '../../src/render/assetPack';
import type { Materials } from '../../src/render/materials';
import { Shutters } from '../../src/render/shutters';

const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson;
const pack = { geometry: () => new THREE.BoxGeometry() } as unknown as AssetPack, materials = { uber: () => new THREE.MeshBasicMaterial() } as unknown as Materials;
const make = (): Shutters => new Shutters(pack, materials, json, 'low');
/** The shutters look only every third frame. */
const frames = (s: Shutters, x: number, z: number, minutes: number, n = 3): void => { for (let i = 0; i < n; i++) s.update(x, z, minutes); };

test('in the bazaar few shutters are down at noon and many at night', () => {
  const s = make();
  frames(s, 22.8, -110, 12 * 60); const noon = s.mesh.count;
  frames(s, 22.8, -110, 3 * 60); const night = s.mesh.count;
  expect(noon).toBeGreaterThan(0); expect(night).toBeGreaterThan(noon * 3);
});

test('nothing is sent to the graphics card while the player walks a few steps', () => {
  const s = make();
  frames(s, 22.8, -110, 12 * 60); const sent = s.mesh.instanceMatrix.version, count = s.mesh.count;
  for (let step = 1; step <= 10; step++) frames(s, 22.8, -110 - step * 0.5, 12 * 60);
  expect(s.mesh.instanceMatrix.version).toBe(sent); expect(s.mesh.count).toBe(count);
  frames(s, 22.8, -170, 12 * 60);
  expect(s.mesh.instanceMatrix.version).toBeGreaterThan(sent);
});
