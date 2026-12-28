import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUALITY } from '../../src/data/quality';
import { PerformanceGuard } from '../../src/render/quality';

const seconds = (g: PerformanceGuard, fps: number, s: number): void => { for (let i = 0; i < fps * s; i++) g.sample(1 / fps); };

describe('performance guard', () => {
  const detail: number[] = [];
  const make = (): PerformanceGuard => new PerformanceGuard({ setPixelRatio: () => undefined, setSize: () => undefined }, 'medium', (k) => detail.push(k));
  beforeEach(() => { detail.length = 0; vi.stubGlobal('devicePixelRatio', 3); vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390); });
  afterEach(() => vi.unstubAllGlobals());

  it('gives up pixels first and model detail only at the lowest resolution', () => {
    const g = make();
    seconds(g, 30, 3); expect(g.current).toBeLessThan(1); expect(g.detail).toBe(1);
    seconds(g, 30, 30); expect(g.current).toBeCloseTo(0.55); expect(detail).toEqual([0.7, 0.45]);
  });
  it('restores model detail first and then the resolution, after a calm spell', () => {
    const g = make(); seconds(g, 30, 30);
    seconds(g, 60, 5); expect(g.detail).toBe(0.45);
    seconds(g, 60, 120); expect(g.detail).toBe(1); expect(g.current).toBe(1);
  });
  it('waits longer after every step up that was too much, so quality does not swing', () => {
    const g = make(); let changes = 0, last = g.detail + g.current;
    for (let i = 0; i < 400; i++) { seconds(g, g.detail > 0.6 ? 30 : 60, 1.6); const now = g.detail + g.current; if (now !== last) changes++; last = now; }
    expect(changes).toBeLessThan(22);
  });
  it('ignores a single long pause', () => { const g = make(); g.sample(4); g.sample(3); expect(g.current).toBe(1); });
});

describe('quality levels', () => {
  it('never ask for less on a better level', () => {
    for (const [a, b] of [['low', 'medium'], ['medium', 'high']] as const) {
      const p = QUALITY[a], q = QUALITY[b];
      expect(q.pixelCap).toBeGreaterThanOrEqual(p.pixelCap); expect(q.city.lod1).toBeGreaterThan(p.city.lod1); expect(q.density).toBeGreaterThan(p.density);
      expect(q.city.far).toBeGreaterThanOrEqual(q.fogReach);
    }
  });
});
