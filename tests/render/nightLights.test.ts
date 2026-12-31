import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { EnvUniforms } from '../../src/render/materials';
import { lightOn } from '../../src/render/nightLights';

const env = (night: number, power: number): EnvUniforms => ({
  uNight: { value: night }, uPower: { value: power }, uLights: { value: [new THREE.Vector4(10, 20, 8, 1), new THREE.Vector4(0, 0, 1, 0)] },
}) as unknown as EnvUniforms;

describe('light on people', () => {
  it('is strongest under the lamp and ends at the edge of its pool', () => {
    expect(lightOn(env(1, 1), 10, 20)).toBeCloseTo(1);
    expect(lightOn(env(1, 1), 14, 20)).toBeCloseTo(0.25);
    expect(lightOn(env(1, 1), 19, 20)).toBe(0);
  });
  it('is off by day and during a power cut', () => {
    expect(lightOn(env(0, 1), 10, 20)).toBe(0);
    expect(lightOn(env(1, 0), 10, 20)).toBe(0);
  });
});
