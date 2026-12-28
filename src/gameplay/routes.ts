import type { Vec3 } from '../core/contracts';
import type { World } from './world';

/** One polyline along the roads through several places. Throws when a leg cannot be driven. */
export function routeThrough(w: World, places: readonly string[]): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 1; i < places.length; i++) {
    const leg = w.roads.findPath(w.city.placeRoadside(places[i - 1]!), w.city.placeRoadside(places[i]!));
    if (leg.length === 0) throw new Error(`No road from "${places[i - 1]}" to "${places[i]}"`);
    out.push(...(out.length ? leg.slice(1) : leg));
  }
  return out;
}

export function lengthOf(path: readonly Vec3[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
  return l;
}

export function pointAlong(path: readonly Vec3[], along: number): Vec3 {
  let left = along;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, l = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= l || i === path.length - 1) {
      const t = l > 0 ? Math.min(1, left / l) : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    }
    left -= l;
  }
  throw new Error('An empty path has no points');
}

/** Evenly spaced gates; the last one is at the final place, less `trim` metres. */
export function sampleRoute(w: World, places: readonly string[], count: number, trim = 0): Vec3[] {
  const path = routeThrough(w, places), total = lengthOf(path) - trim;
  return Array.from({ length: count }, (_, i) => pointAlong(path, (total * (i + 1)) / count));
}

/** A walking route: kerb points beside the road between places, ending where a person can stand. */
export function footPath(w: World, places: readonly string[], length = Infinity): Vec3[] {
  const out: Vec3[] = [w.places.stand(places[0]!)];
  for (let i = 1; i < places.length; i++) {
    const from = w.places.stand(places[i - 1]!), to = w.places.stand(places[i]!);
    const road = w.roads.findPath(from, to), total = lengthOf(road);
    for (let d = 8; d < total - 8; d += 9) out.push(w.places.kerbNear(pointAlong(road, d), 1));
    out.push(to);
  }
  let left = length, first = out.length - 1;
  while (first > 0 && left > 0) { left -= Math.hypot(out[first]!.x - out[first - 1]!.x, out[first]!.z - out[first - 1]!.z); first--; }
  return out.slice(first);
}
