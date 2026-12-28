import { clamp } from '../core/contracts';
import type { Pose, Vec3 } from '../core/contracts';
import { VEHICLES } from '../data/balance';
import type { Vehicle } from './entities';

export const dist2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) ** 2 + (az - bz) ** 2;
export const distance = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);

/** Shortest-way angle interpolation helper. */
export function approachAngle(from: number, to: number, step: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + clamp(d, -step, step);
}

export const approach = (from: number, to: number, step: number): number =>
  from < to ? Math.min(to, from + step) : Math.max(to, from - step);

/** Coordinates of a point in the frame of a pose: `f` forward, `r` to the right. */
export const localForward = (p: Pose, x: number, z: number): number => (x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw);
export const localRight = (p: Pose, x: number, z: number): number => -(x - p.x) * Math.cos(p.yaw) + (z - p.z) * Math.sin(p.yaw);

/** World point at (forward, right) from a pose. */
export function offsetPoint(p: { x: number; y: number; z: number; yaw: number }, forward: number, right: number, out: Vec3): Vec3 {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  out.x = p.x + s * forward - c * right;
  out.z = p.z + c * forward + s * right;
  out.y = p.y;
  return out;
}

/** Distance from a point to the body box of a vehicle, 0 inside. Ignores the trolley. */
export function distanceToVehicle(v: Vehicle, x: number, z: number): number {
  const s = VEHICLES[v.type];
  const f = Math.max(0, Math.abs(localForward(v.pose, x, z)) - s.length / 2);
  const r = Math.max(0, Math.abs(localRight(v.pose, x, z)) - s.width / 2);
  return Math.hypot(f, r);
}

export interface Contact { nx: number; nz: number; depth: number; x: number; z: number }
export interface Box { x: number; z: number; yaw: number; hl: number; hw: number }

const halfExtent = (b: Box, ax: number, az: number): number =>
  Math.abs(Math.sin(b.yaw) * ax + Math.cos(b.yaw) * az) * b.hl + Math.abs(-Math.cos(b.yaw) * ax + Math.sin(b.yaw) * az) * b.hw;

/** Separating-axis test of two ground boxes. The normal points from b to a. */
export function boxContact(a: Box, b: Box, out: Contact): boolean {
  const dx = a.x - b.x, dz = a.z - b.z;
  let best = Infinity;
  for (let i = 0; i < 4; i++) {
    const yaw = i < 2 ? a.yaw : b.yaw;
    const ax = i % 2 === 0 ? Math.sin(yaw) : -Math.cos(yaw);
    const az = i % 2 === 0 ? Math.cos(yaw) : Math.sin(yaw);
    const d = dx * ax + dz * az;
    const depth = halfExtent(a, ax, az) + halfExtent(b, ax, az) - Math.abs(d);
    if (depth <= 0) return false;
    if (depth < best) {
      best = depth;
      const sign = d < 0 ? -1 : 1;
      out.nx = ax * sign; out.nz = az * sign; out.depth = depth;
    }
  }
  // Contact point: midway between the centres, clamped into b.
  const f = clamp((dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) * 0.6, -b.hl, b.hl);
  const r = clamp((-dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw)) * 0.6, -b.hw, b.hw);
  out.x = b.x + Math.sin(b.yaw) * f - Math.cos(b.yaw) * r;
  out.z = b.z + Math.cos(b.yaw) * f + Math.sin(b.yaw) * r;
  return true;
}
