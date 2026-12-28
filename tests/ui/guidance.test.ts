import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/core/contracts';
import { GuideVoice, RouteReader, routeLength } from '../../src/ui/core/guidance';
import { realCity } from '../gameplay/helpers';

const { city, roads } = realCity();
const json = city.json, reader = new RouteReader(json);
const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const crossing = ((): Vec3 => {
  const count = new Map<number, number>();
  for (const [a, b] of json.graph.edges) for (const n of [a, b]) count.set(n, (count.get(n) ?? 0) + 1);
  const [x, y] = json.graph.nodes[[...count].find(([, c]) => c >= 4)![0]]!;
  return v(x, -y);
})();

describe('turn by turn', () => {
  // Facing south is +z; the driver's left is then east, +x.
  it('tells left from right', () => {
    const { x, z } = crossing, from = v(x, z - 100);
    expect(reader.next([from, crossing, v(x + 100, z)], from, 0)).toMatchObject({ kind: 'left', distance: 100 });
    expect(reader.next([from, crossing, v(x - 100, z)], from, 0)).toMatchObject({ kind: 'right', distance: 100 });
  });
  it('asks to turn around when the route starts behind, and knows the end', () => {
    const { x, z } = crossing, from = v(x, z - 100);
    expect(reader.next([from, crossing, v(x, z + 100)], from, Math.PI)?.kind).toBe('back');
    expect(reader.next([from, v(x, z - 90)], from, 0)?.kind).toBe('arrive');
    expect(reader.next([], from, 0)).toBeNull();
  });
  it('speaks for each turn at most twice, and says when it is over', () => {
    const goal = city.placeRoadside('dargah'), start = city.placeRoadside('station');
    const route = roads.findPath(start, goal), voice = new GuideVoice(), said: string[] = [];
    const total = routeLength(route);
    expect(total).toBeGreaterThan(1000);
    let left = route.map((p) => ({ ...p })), at = left[0]!, turns = 0, last = '';
    while (left.length > 1) {
      const next = left[1]!, d = Math.hypot(next.x - at.x, next.z - at.z);
      if (d < 2) { left = left.slice(1); at = left[0]!; continue; }
      const heading = Math.atan2(next.x - at.x, next.z - at.z);
      at = { x: at.x + ((next.x - at.x) / d) * 2, y: 0, z: at.z + ((next.z - at.z) / d) * 2 };
      left[0] = at;
      const s = reader.next(left, at, heading), key = s ? `${s.kind}${Math.round(s.x / 30)},${Math.round(s.z / 30)}` : '';
      if (s && (s.kind === 'left' || s.kind === 'right') && key !== last) { turns++; last = key; }
      const word = voice.step(s, 0.2, 36);
      if (word) said.push(word);
    }
    expect(said.filter((w) => w === 'arrived')).toHaveLength(1);
    expect(said.at(-1)).toBe('arrived');
    expect(turns).toBeGreaterThan(1);
    expect(said.length).toBeLessThanOrEqual(turns * 2 + 1);
    expect(said).not.toContain('back');
  });
});
