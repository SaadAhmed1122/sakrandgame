import { describe, expect, it } from 'vitest';
import { revs } from '../../src/audio/engines';
import { TUNINGS } from '../../src/engine/tunings';
import type { VehicleId } from '../../src/core/contracts';

describe('engine sound', () => {
  it('turns real engine speed into 0 to 1 for every vehicle', () => {
    for (const type of Object.keys(TUNINGS) as VehicleId[]) {
      const { idleRpm, maxRpm } = TUNINGS[type];
      expect(revs(type, idleRpm)).toBe(0);
      expect(revs(type, maxRpm)).toBe(1);
      expect(revs(type, maxRpm * 2)).toBe(1);
      expect(revs(type, 0)).toBe(0);
    }
  });
});
