import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CityJson } from '../../src/core/contracts';
import { MapTiles } from '../../src/ui/core/mapTiles';
import { makeSim } from '../gameplay/helpers';

/** Counts what is painted. Every look at the clock is a millisecond, so a picture has time for a few steps only. */
let canvases = 0, corners = 0, clock = 0;
class FakePath { moveTo(): void {} lineTo(): void {} closePath(): void {} }
const context = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, { get: (o, k) => o[k as string] ?? ((): unknown => { if (k === 'moveTo') corners++; return undefined; }), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  canvases = corners = clock = 0;
  vi.stubGlobal('Path2D', FakePath); vi.stubGlobal('document', { createElement: () => { canvases++; const c = context(); return { width: 0, height: 0, getContext: () => c }; } });
  vi.spyOn(performance, 'now').mockImplementation(() => clock++);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const city: CityJson = makeSim({ density: 0 }).sim.world.city.json;
/** Draws until nothing is missing and returns how many pictures that took. */
const settle = (m: MapTiles, x: number, z: number, theme: 'day' | 'night' = 'day'): number => { for (let i = 1; i < 3000; i++) if (m.draw(context(), x, z, 150, 150, 0.9, 6, theme)) return i; throw new Error('The map is never finished'); };

describe('the small map', () => {
  it('paints a little in each picture and is complete in the end', () => {
    const m = new MapTiles(city); expect(settle(m, 0, 0)).toBeGreaterThan(5); expect(corners).toBeGreaterThan(200);
    expect(m.draw(context(), 0, 0, 150, 150, 0.9, 6, 'day')).toBe(true);
  });

  it('has the next parts ready before the player arrives', () => {
    const m = new MapTiles(city); settle(m, 0, 0); for (let i = 0; i < 600; i++) m.draw(context(), 0, 0, 150, 150, 0.9, 6, 'day');
    const before = canvases; for (let x = 0; x <= 50; x += 10) expect(m.draw(context(), x, 0, 150, 150, 0.9, 6, 'day'), `at ${x}`).toBe(true);
    for (let i = 0; i < 50; i++) m.draw(context(), 0, 0, 150, 150, 0.9, 6, 'day'); expect(canvases).toBe(before); // and nothing is painted twice
  });

  it('first paints what is seen, also in the middle of preparing something else', () => {
    const m = new MapTiles(city); settle(m, 0, 0); m.draw(context(), 0, 0, 150, 150, 0.9, 6, 'day');
    expect(settle(m, 900, 300)).toBeLessThan(1500); expect(settle(m, 900, 300, 'night')).toBeLessThan(1500);
  });
});
