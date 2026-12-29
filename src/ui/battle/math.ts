import type { BagView, Circle } from '../../core/battle';

const TAU = Math.PI * 2;

/** Compass degrees, 0 north and 90 east, of a direction in the yaw convention. */
export const bearing = (yaw: number): number => (((180 - (yaw * 180) / Math.PI) % 360) + 360) % 360;

/** Clockwise from straight ahead, -PI..PI: where something lies on the screen when the camera looks along `camYaw`. */
export function onScreen(yaw: number, camYaw: number): number {
  const a = (((camYaw - yaw) % TAU) + TAU) % TAU;
  return a > Math.PI ? a - TAU : a;
}

/** Half the opening of the crosshair in CSS pixels, for a spread in radians and the vertical field of view in degrees. */
export function spreadPixels(spread: number, height: number, fov: number, zoom: number): number {
  return (Math.tan(Math.min(0.6, Math.max(0, spread))) / Math.tan((fov * Math.PI) / 360)) * (height / 2) * Math.max(1, zoom);
}

/** Metres to the edge of a circle, 0 inside. */
export const metresOutside = (c: Circle, x: number, z: number): number => Math.max(0, Math.hypot(x - c.x, z - c.z) - c.r);

export const countOf = (bag: BagView, id: string): number => { let n = 0; for (const s of bag.items) if (s.id === id) n += s.count; return n; };
