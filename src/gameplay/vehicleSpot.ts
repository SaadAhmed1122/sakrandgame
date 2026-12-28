import type { Vec3, VehicleId } from '../core/contracts';
import { VEHICLES } from '../data/balance';
import { lengthOf, pointAlong } from './routes';
import type { World } from './world';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const WIDE = 8, WIDE_STOP = 60;
const SHIFTS = [0, 5, -5, 10, -10, 16, -16, 24, -24];

export interface Spot { x: number; y: number; z: number; yaw: number }

/** Free space for a vehicle at the kerb near a place. Unseen AI vehicles are cleared away for it. */
export function vehicleSpot(w: World, place: string, type: VehicleId, toward: Vec3 | null = null, wide = isLong(type)): Spot {
  const spec = VEHICLES[type], base = facing(w, roomy(w, w.city.placeRoadside(place), wide, 150), toward);
  for (const shift of SHIFTS) {
    const near = w.roads.nearestOnRoad(base.x + Math.sin(base.yaw) * shift, base.z + Math.cos(base.yaw) * shift, base.y);
    if (!near.edge) continue;
    const yaw = Math.cos(near.yaw - base.yaw) < 0 ? near.yaw + Math.PI : near.yaw;
    for (const out of [near.edge.width / 2 - spec.width / 2 + 0.2, near.edge.width / 4, 0]) {
      const x = near.x + Math.cos(yaw) * out, z = near.z - Math.sin(yaw) * out;
      if (!clearOfWalls(w, x, near.y, z, yaw, spec.length + spec.trailer, spec.width) || !clearOfVehicles(w, x, near.y, z, spec.length / 2 + 1)) continue;
      return { x, y: near.y, z, yaw };
    }
  }
  return base;
}

const isLong = (type: VehicleId): boolean => VEHICLES[type].width > 2 || VEHICLES[type].trailer > 0;

/** Where a vehicle of this type stops for a place. */
export function stopFor(w: World, place: string, type: VehicleId | null): Spot {
  return roomy(w, w.city.placeRoadside(place), type !== null && isLong(type), WIDE_STOP);
}

/** Trucks and buses wait on the nearest wide street, not in a lane they could never leave. */
function roomy(w: World, base: Spot, wide: boolean, range: number): Spot {
  if (!wide) return base;
  for (let r = 0; r <= range; r += 15) for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
    const at = w.roads.nearestOnRoad(base.x + Math.sin(a) * r, base.z + Math.cos(a) * r, base.y);
    if (at.edge && at.edge.width >= WIDE && at.dist < 12) {
      const out = at.edge.width / 2 - 1.8;
      return { x: at.x + Math.cos(at.yaw) * out, y: at.y, z: at.z - Math.sin(at.yaw) * out, yaw: at.yaw };
    }
  }
  return base;
}

/** Turned the way the route leaves, where the road allows both directions. */
function facing(w: World, base: Spot, toward: Vec3 | null): Spot {
  const path = toward ? w.roads.findPath(base, toward) : [];
  if (path.length < 2) return base;
  const at = pointAlong(path, Math.min(25, lengthOf(path)));
  if ((at.x - base.x) * Math.sin(base.yaw) + (at.z - base.z) * Math.cos(base.yaw) >= 0) return base;
  const edge = w.roads.nearestOnRoad(base.x, base.z, base.y).edge;
  const twoWay = edge !== null && w.roads.edgesFrom(edge.b).some((e) => e.b === edge.a);
  return twoWay ? { ...base, yaw: base.yaw + Math.PI } : base;
}

function clearOfWalls(w: World, x: number, y: number, z: number, yaw: number, length: number, width: number): boolean {
  for (let f = -length / 2; f <= length / 2; f += width * 0.8) {
    if (w.collision.resolveCircle(x + Math.sin(yaw) * f, z + Math.cos(yaw) * f, y, width / 2 + 0.05, 2, true, push)) return false;
  }
  return true;
}

function clearOfVehicles(w: World, x: number, y: number, z: number, range: number): boolean {
  for (let guard = 0; guard < 4; guard++) {
    const v = w.vehicles.nearest(x, z, y, range);
    if (!v) return true;
    if ((v.role !== 'traffic' && v.role !== 'parked') || w.inSight(v.pose.x, v.pose.y, v.pose.z)) return false;
    w.vehicles.remove(v);
  }
  return false;
}
