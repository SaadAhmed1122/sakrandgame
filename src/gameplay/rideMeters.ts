import { wrapAngle } from '../core/contracts';
import type { Vehicle } from './entities';
import type { FailReason } from './content/text';
import type { TaskRunner } from './taskRunner';
import type { World } from './world';

export type MeterId = 'comfort' | 'cargo' | 'safety';
const FAIL_BY: Readonly<Record<MeterId, FailReason>> = { comfort: 'comfort', cargo: 'cargo', safety: 'safety' };
/** m/s² that passengers and cane put up with. */
const COMFORT_LIMIT = 5, SETTLE = 0.002, LOAD_LIMIT = 3.3;

/** Speed changes in m/s up to this are a scrape, not a crash. */
const SCRAPE = 1.3;

/** How passengers, cargo, cane and bystanders are faring, 0..1. A meter counts only once it is in use. */
export class RideMeters {
  private readonly values: Record<MeterId, number> = { comfort: 1, cargo: 1, safety: 1 };
  private readonly used = new Set<MeterId>();
  private lastSpeed = 0; private lastYaw = 0; private pull = 0; private turn = 0;

  constructor(private readonly w: World, private readonly t: TaskRunner) {}

  reset(fragile: boolean): void {
    this.used.clear();
    this.values.comfort = this.values.cargo = this.values.safety = 1;
    this.pull = this.turn = this.lastSpeed = 0;
    if (fragile) this.used.add('cargo');
  }

  value(id: MeterId): number { return this.values[id]; }
  use(id: MeterId): void { this.used.add(id); }

  /** The meter the player should watch now. */
  shown(): { label: string; value: number } | null {
    const v = this.t.vehicle;
    if (this.t.def?.minLoad !== undefined && v) return { label: 'load', value: v.loaded };
    if (this.used.has('safety')) return { label: 'safety', value: this.values.safety };
    if (this.used.has('comfort') && this.t.riders > 0) return { label: 'comfort', value: this.values.comfort };
    if (this.used.has('cargo')) return { label: 'cargo', value: this.values.cargo };
    return null;
  }

  wear(id: MeterId, amount: number): void {
    if (!this.used.has(id) || amount <= 0) return;
    this.values[id] = Math.max(0, this.values[id] - amount * this.w.scale.damage);
    if (this.values[id] <= 0) this.t.fail(FAIL_BY[id]);
  }

  impact(v: Vehicle, dv: number): void {
    if (dv < SCRAPE) return;
    if (v.loaded > 0 && v.type === 'tractor_trolley') v.loaded = Math.max(0, v.loaded - dv * 0.035);
    this.wear('cargo', (dv - SCRAPE) * 0.05);
    if (this.t.riders > 0) this.wear('comfort', (dv - SCRAPE) * 0.06);
  }

  step(dt: number): void {
    const v = this.w.player.vehicle;
    if (!v || (this.t.vehicle && v !== this.t.vehicle)) { this.lastSpeed = 0; return; }
    const a = Math.min(12, Math.abs(v.speed - this.lastSpeed) / dt), yawRate = wrapAngle(v.pose.yaw - this.lastYaw) / dt;
    this.lastSpeed = v.speed; this.lastYaw = v.pose.yaw;
    this.pull += (a - this.pull) * 0.12;
    this.turn += (Math.min(12, Math.abs(yawRate * v.speed)) - this.turn) * 0.12;
    if (this.t.riders > 0) this.wear('comfort', (Math.max(0, this.pull - COMFORT_LIMIT) + Math.max(0, this.turn - COMFORT_LIMIT)) * 0.03 * dt);
    // Passengers settle down again while the ride is smooth.
    if (this.t.riders > 0 && this.values.comfort > 0 && this.pull < 3 && this.turn < 3 && v.speed > 3) this.values.comfort = Math.min(1, this.values.comfort + SETTLE * dt);
    if (v.loaded > 0 && this.turn > LOAD_LIMIT) v.loaded = Math.max(0, v.loaded - (this.turn - LOAD_LIMIT) * 0.05 * dt);
    const least = this.t.def?.minLoad;
    if (least !== undefined && this.t.index > 0 && v === this.t.vehicle && v.loaded < least) this.t.fail('cargo');
  }
}
