import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUALITY } from '../../src/data/quality';
import { chooseQuality, PerformanceGuard } from '../../src/render/quality';

const seconds = (g: PerformanceGuard, fps: number, s: number): void => { for (let i = 0; i < fps * s; i++) g.sample(1 / fps); };

describe('performance guard', () => {
  const detail: number[] = [];
  const make = (): PerformanceGuard => new PerformanceGuard({ setPixelRatio: () => undefined, setSize: () => undefined }, 'medium', (k) => detail.push(k));
  beforeEach(() => { detail.length = 0; vi.stubGlobal('devicePixelRatio', 3); vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390); });
  afterEach(() => vi.unstubAllGlobals());

  it('gives up pixels first and model detail only at the lowest resolution', () => {
    const g = make();
    seconds(g, 30, 4); expect(g.current).toBeLessThan(1); expect(g.detail).toBe(1);
    seconds(g, 25, 30); expect(g.current).toBeCloseTo(0.7); expect(detail).toEqual([0.7, 0.45]);
  });
  it('restores model detail first and then the resolution, after a calm spell', () => {
    const g = make(); seconds(g, 25, 30);
    seconds(g, 60, 3); expect(g.detail).toBe(0.45);
    seconds(g, 60, 120); expect(g.detail).toBe(1); expect(g.current).toBe(1);
  });
  it('waits longer after every step up that was too much, so quality does not swing', () => {
    const g = make(); let changes = 0, last = g.detail + g.current;
    for (let i = 0; i < 400; i++) { seconds(g, g.detail > 0.6 ? 30 : 60, 1.6); const now = g.detail + g.current; if (now !== last) changes++; last = now; }
    expect(changes).toBeLessThan(22);
  });
  it('keeps the picture sharp through short stutters', () => {
    const g = make();
    for (let i = 0; i < 20; i++) { seconds(g, 60, 3); g.sample(0.15); g.sample(0.2); g.sample(0.09); }
    expect(g.current).toBe(1);
    seconds(g, 30, 1.6); seconds(g, 60, 3); expect(g.current).toBe(1);
  });
  it('still reacts when every frame is very long', () => { const g = make(); seconds(g, 10, 40); expect(g.current).toBeLessThan(1); });
  it('gives the full picture back when the browser itself holds the rate at 30', () => {
    const g = make(); seconds(g, 30, 40); expect(g.current).toBe(1); expect(g.detail).toBe(1);
    seconds(g, 30, 120); expect(g.current).toBe(1); expect(g.detail).toBe(1);
    seconds(g, 20, 40); expect(g.current).toBeCloseTo(0.7);
  });
  it('stays on fewer pixels when the full picture really is slower, and tries ever less often', () => {
    const g = make(); let full = 0;
    for (let i = 0; i < 400; i++) { seconds(g, g.current > 0.9 ? 20 : 30, 1.6); if (i > 20 && g.current > 0.9) full++; }
    expect(g.current).toBeCloseTo(0.7); expect(full).toBeLessThan(20);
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

describe('first quality level', () => {
  it('gives iPhones the medium level although Safari hides their real core count', () => {
    for (const cores of [2, 4]) expect(chooseQuality({ touch: true, gpu: 'Apple GPU', cores, memory: 4 })).toBe('medium');
  });
  it('keeps weak phones and software drawing on low', () => {
    expect(chooseQuality({ touch: true, gpu: 'Mali-G52 MC2', cores: 8, memory: 4 })).toBe('low');
    expect(chooseQuality({ touch: true, gpu: 'Adreno (TM) 740', cores: 8, memory: 2 })).toBe('low');
    expect(chooseQuality({ touch: false, gpu: 'Google SwiftShader', cores: 16, memory: 8 })).toBe('low');
  });
  it('keeps strong Android phones on medium and Apple computers on high', () => {
    expect(chooseQuality({ touch: true, gpu: 'Adreno (TM) 740', cores: 8, memory: 8 })).toBe('medium');
    expect(chooseQuality({ touch: false, gpu: 'Apple M2', cores: 8, memory: 8 })).toBe('high');
  });
});
