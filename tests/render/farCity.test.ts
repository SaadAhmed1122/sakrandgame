import { expect, it } from 'vitest';
import * as THREE from 'three';
import type { CityJson } from '../../src/core/contracts';
import type { EnvUniforms } from '../../src/render/materials';
import { createFarCity } from '../../src/render/farCity';

const json = { instances: { BLDG_House_01: [[10, 20, 0, 1, 0]], BLDG_Shop_02: [[14, 20, 0, 1, 1]], PROP_Bench: [[0, 0, 0, 1, 0]] } } as unknown as CityJson;
const geometry = (roofs: boolean): THREE.BufferGeometry => (createFarCity(json, {} as EnvUniforms, 130, { far: 650, roofs }).children[0] as THREE.InstancedMesh).geometry;

it('draws distant houses without a floor, and with a room on the roof only where the level allows it', () => {
  expect(geometry(false).index!.count / 3).toBe(10);
  expect(geometry(true).index!.count / 3).toBe(20);
  const { position, normal } = geometry(false).attributes, index = geometry(false).index!;
  for (let i = 0; i < index.count; i++) expect(normal!.getY(index.getX(i)), 'no face looks down').toBeGreaterThanOrEqual(0);
  expect(position!.count).toBe(24);
});
