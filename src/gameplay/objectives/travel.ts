import type { Vec3 } from '../../core/contracts';
import { KMH } from '../../data/balance';
import { TEXT } from '../content/text';
import type { ObjectiveOf } from '../missionTypes';
import { sampleRoute } from '../routes';
import { stopFor } from '../vehicleSpot';
import { ObjectiveLogic } from './base';

const DRIVE_RADIUS = 9, DROP_RADIUS = 9, FOOT_RADIUS = 3.5, GATE_RADIUS = 9, PARADE_TRAFFIC = 0.25;

export class GotoLogic extends ObjectiveLogic<ObjectiveOf<'goto'>> {
  override start(): void {
    this.target = this.w.places.stand(this.o.place);
    this.mark('goto', 'objective', this.target, this.radius);
  }
  private get radius(): number { return this.o.radius ?? FOOT_RADIUS; }
  step(): boolean { return this.w.player.view.onFoot && this.target !== null && this.distanceTo(this.target) < this.radius; }
}

export class EnterVehicleLogic extends ObjectiveLogic<ObjectiveOf<'enter_vehicle'>> {
  override start(): void {
    const have = this.t.vehicle;
    if (!have || have.type !== this.o.vehicle || this.distanceTo(have.pose) > 80) this.t.spawnVehicle(this.o.vehicle, this.o.place);
    const v = this.t.vehicle;
    if (!v) throw new Error('The task vehicle was not created');
    if (this.o.loaded) v.loaded = 1;
    this.target = v.pose;
    this.mark('vehicle', 'objective', v.pose, v.spec.length * 0.6);
  }
  step(): boolean {
    const v = this.t.vehicle, m = this.markers[0];
    if (!v || !m) return false;
    // The pose object changes when the vehicle becomes physical.
    this.target = v.pose; m.x = v.pose.x; m.y = v.pose.y; m.z = v.pose.z;
    return this.inTaskVehicle && this.w.player.mode === 'driving';
  }
}

export class DriveToLogic extends ObjectiveLogic<ObjectiveOf<'drive_to'>> {
  override readonly needsVehicle = true;
  override start(): void {
    this.target = stopFor(this.w, this.o.place, this.t.vehicle?.type ?? null);
    this.mark('drive', 'objective', this.target, (this.o.radius ?? DRIVE_RADIUS) - 3);
  }
  step(): boolean { return this.target !== null && this.parkedAt(this.target, this.o.radius ?? DRIVE_RADIUS); }
}

export class DeliverLogic extends ObjectiveLogic<ObjectiveOf<'deliver'>> {
  override readonly needsVehicle = !this.o.onFoot;
  private readonly points: Vec3[] = [];
  private readonly done: boolean[] = [];

  override start(): void {
    this.o.places.forEach((id, i) => {
      const at = this.o.onFoot ? this.w.places.stand(id) : stopFor(this.w, id, this.t.vehicle?.type ?? null);
      this.points.push(at); this.done.push(false);
      this.mark(`drop${i}`, 'objective', at, DROP_RADIUS - 3, null, this.w.city.placeName(id, 'en'));
    });
    this.progress = { value: 0, max: this.points.length };
    this.aimAtNearest();
  }

  step(): boolean {
    const p = this.progress!;
    for (let i = 0; i < this.points.length; i++) {
      if (this.done[i] || !this.reached(this.points[i]!)) continue;
      this.done[i] = true;
      this.markers.splice(this.markers.findIndex((m) => m.id === `task_drop${i}`), 1);
      p.value++;
      this.aimAtNearest();
    }
    return p.value === this.points.length;
  }

  private reached(at: Vec3): boolean {
    return this.o.onFoot ? this.w.player.view.onFoot && this.distanceTo(at) < FOOT_RADIUS : this.parkedAt(at, DROP_RADIUS, 2.2);
  }

  private aimAtNearest(): void {
    let best = Infinity;
    for (let i = 0; i < this.points.length; i++) {
      const d = this.done[i] ? Infinity : this.distanceTo(this.points[i]!);
      if (d < best) { best = d; this.target = this.points[i]!; }
    }
  }
}

export class CheckpointsLogic extends ObjectiveLogic<ObjectiveOf<'checkpoints'>> {
  override readonly needsVehicle = true;
  private gates: Vec3[] = [];
  private slow = 0;

  override start(): void {
    this.gates = sampleRoute(this.w, this.o.route, this.o.count, this.o.trim);
    this.progress = { value: 0, max: this.gates.length };
    // The police keep other traffic off a parade.
    if (this.o.maxKmh !== undefined) this.w.traffic.share = PARADE_TRAFFIC;
    this.mark('gate', 'checkpoint', this.gates[0]!, GATE_RADIUS - 2);
    this.mark('gate_next', 'waypoint', this.gates[1] ?? this.gates[0]!, GATE_RADIUS - 4);
    this.aim();
  }

  step(dt: number): boolean {
    const p = this.progress!, gate = this.gates[p.value];
    if (!gate) return true;
    if (this.o.maxKmh !== undefined) this.watchPace(dt, this.o.maxKmh);
    const own = this.t.vehicle === null ? this.w.player.vehicle !== null : this.inTaskVehicle;
    if (!own || this.distanceTo(gate) > GATE_RADIUS) return false;
    p.value++;
    this.aim();
    return p.value >= this.gates.length;
  }

  override dispose(): void { this.w.traffic.share = 1; }

  private aim(): void {
    const i = this.progress!.value, now = this.gates[i], next = this.gates[i + 1];
    const [a, b] = this.markers;
    if (!now || !a) return;
    this.target = now;
    a.x = now.x; a.y = now.y; a.z = now.z;
    if (next && b) { b.x = next.x; b.y = next.y; b.z = next.z; } else if (b) this.markers.length = 1;
  }

  /** Parades keep a walking pace: too fast is dangerous, and standing still tries everyone's patience. */
  private watchPace(dt: number, maxKmh: number): void {
    if (!this.inTaskVehicle) return;
    const kmh = this.w.player.speed * KMH, started = this.progress!.value > 0;
    if (kmh > maxKmh) { this.t.wear('safety', ((kmh - maxKmh) / 12 + 0.6) * 0.08 * dt); this.t.hint(TEXT.tooFast); return; }
    this.slow = started && kmh < (this.o.minKmh ?? 0) ? this.slow + dt : 0;
    if (this.slow > 7) { this.t.wear('safety', 0.02 * dt); this.t.hint(TEXT.tooSlow); }
  }
}
