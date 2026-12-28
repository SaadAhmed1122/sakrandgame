import { VEHICLE_IDS } from '../core/contracts';
import type { VehicleId } from '../core/contracts';
import type { Vehicle } from './entities';
import { dist2 } from './geometry';
import { isRecord, list, num, str } from './guards';
import type { World } from './world';

export interface OwnedEntry { key: string; type: VehicleId; paint: number; variant: number; health: number; fuel: number; x: number; y: number; z: number; yaw: number }

const SHOW = 180, HIDE = 260, CHECK_EVERY = 15;

/** The player's own vehicles stay where they were left, even when the player goes far away or reloads. */
export class OwnedVehicles {
  readonly entries: OwnedEntry[] = [];
  private nextKey = 1;

  constructor(private readonly w: World) {}

  add(type: VehicleId, paint: number, at: { x: number; y: number; z: number; yaw: number }): OwnedEntry {
    const e: OwnedEntry = { key: `v${this.nextKey++}`, type, paint, variant: 0, health: 1, fuel: 1, x: at.x, y: at.y, z: at.z, yaw: at.yaw };
    this.entries.push(e);
    return e;
  }

  step(): void {
    if (this.w.tick % CHECK_EVERY !== 0) return;
    const p = this.w.player.pos;
    for (const e of this.entries) {
      const v = this.find(e.key);
      if (v) this.keep(e, v, p.x, p.z);
      else if (dist2(e.x, e.z, p.x, p.z) < SHOW * SHOW) this.show(e);
    }
  }

  save(): OwnedEntry[] {
    for (const e of this.entries) { const v = this.find(e.key); if (v) this.record(e, v); }
    return this.entries.map((e) => ({ ...e }));
  }

  load(data: unknown): void {
    this.entries.length = 0;
    for (const raw of list(data)) {
      if (!isRecord(raw)) continue;
      const type = VEHICLE_IDS.find((id) => id === raw['type']);
      if (!type) continue;
      this.entries.push({
        key: str(raw['key'], `v${this.nextKey}`), type, paint: num(raw['paint'], 0xffffff), variant: num(raw['variant'], 0),
        health: num(raw['health'], 1), fuel: num(raw['fuel'], 1), x: num(raw['x'], 0), y: num(raw['y'], 0), z: num(raw['z'], 0), yaw: num(raw['yaw'], 0),
      });
      this.nextKey = this.entries.length + 1;
    }
    this.nextKey = Math.max(this.nextKey, ...this.entries.map((e) => Number(e.key.slice(1)) + 1 || 1));
  }

  find(key: string): Vehicle | null {
    for (const v of this.w.vehicles.list) if (v.owned === key) return v;
    return null;
  }

  show(e: OwnedEntry): Vehicle {
    this.w.traffic.makeRoom();
    const v = this.w.vehicles.spawn(e.type, e.x, e.y, e.z, e.yaw, 'owned');
    v.owned = e.key; v.paint = e.paint; v.variant = e.variant; v.health = e.health; v.fuel = e.fuel; v.taken = true;
    return v;
  }

  private keep(e: OwnedEntry, v: Vehicle, x: number, z: number): void {
    this.record(e, v);
    if (v.id !== this.w.player.view.vehicleId && dist2(v.pose.x, v.pose.z, x, z) > HIDE * HIDE) this.w.vehicles.remove(v);
  }

  private record(e: OwnedEntry, v: Vehicle): void {
    e.x = v.pose.x; e.y = v.pose.y; e.z = v.pose.z; e.yaw = v.pose.yaw;
    e.health = v.health; e.fuel = v.fuel; e.paint = v.paint; e.variant = v.variant;
  }
}
