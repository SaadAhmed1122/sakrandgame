import { describe, expect, it } from 'vitest';
import { QUALITY } from '../../src/data/quality';
import { headCone, lampCone } from '../../src/render/lightCones';

describe('visible light', () => {
  it('builds one sound shape for lamps and one for headlights', () => {
    for (const [g, halos] of [[lampCone(), 1], [headCone(), 2]] as const) {
      const n = g.getAttribute('position').count, halo = [...g.getAttribute('aHalo').array];
      expect(Math.max(...g.getIndex()!.array)).toBe(n - 1);
      expect(halo).toHaveLength(n); expect(halo.filter((h) => h > 0)).toHaveLength(halos * 4);
      expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
    }
  });
  it('spares the low level every step that draws the screen or the town again', () => {
    expect(QUALITY.low.screen).toEqual({ bloom: 0, rays: false, motion: false, mirror: 0 });
    expect(QUALITY.medium.screen.mirror).toBe(0);
  });
});
