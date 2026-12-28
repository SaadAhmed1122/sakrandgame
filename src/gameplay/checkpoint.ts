import { VEHICLE_IDS } from '../core/contracts';
import { isRecord, num } from './guards';
import type { Checkpoint, VehicleRecord } from './taskRunner';

/** Reads a checkpoint from a save file. Null when it is missing or does not fit the mission. */
export function parseCheckpoint(data: unknown, objectives: number): Checkpoint | null {
  if (!isRecord(data)) return null;
  const index = num(data['index'], -1), x = num(data['x'], NaN), z = num(data['z'], NaN);
  if (!Number.isInteger(index) || index < 0 || index >= objectives || Number.isNaN(x) || Number.isNaN(z)) return null;
  return { index, x, y: num(data['y'], 0), z, yaw: num(data['yaw'], 0), driving: data['driving'] === true, vehicle: parseVehicle(data['vehicle']) };
}

function parseVehicle(data: unknown): VehicleRecord | null {
  if (!isRecord(data)) return null;
  const type = VEHICLE_IDS.find((id) => id === data['type']);
  if (!type) return null;
  return {
    type, x: num(data['x'], 0), y: num(data['y'], 0), z: num(data['z'], 0), yaw: num(data['yaw'], 0), health: num(data['health'], 1),
    fuel: num(data['fuel'], 1), loaded: num(data['loaded'], 0), paint: num(data['paint'], 0), variant: num(data['variant'], 0),
  };
}
