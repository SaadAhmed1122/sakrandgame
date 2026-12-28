import type { CharacterId, Localized, MarkerView, MinigameKind, Vec3, VehicleId } from '../core/contracts';
import { voiceId } from '../data/voices';
import { TEXT, type FailReason } from './content/text';
import type { Npc, Vehicle } from './entities';
import { distance } from './geometry';
import type { ActorDef, Effects, LineDef, Objective } from './missionTypes';
import type { ObjectiveLogic } from './objectives/base';
import { createLogic } from './objectives/create';
import { MinigameLogic, PhotoLogic } from './objectives/actions';
import { RideMeters, type MeterId } from './rideMeters';
import { vehicleSpot } from './vehicleSpot';
import type { World } from './world';

export interface TaskDef {
  id: string; title: Localized; objectives: readonly Objective[]; actors: Readonly<Record<string, ActorDef>>;
  minLoad?: number; fragile?: boolean;
}
export interface VehicleRecord { type: VehicleId; x: number; y: number; z: number; yaw: number; health: number; fuel: number; loaded: number; paint: number; variant: number }
export interface Checkpoint { index: number; x: number; y: number; z: number; yaw: number; driving: boolean; vehicle: VehicleRecord | null }
export interface TaskHooks { onCheckpoint?(c: Checkpoint): void; onDone(): void; onFail(reason: FailReason): void }

const ABANDON_RANGE = 60, ABANDON_SECONDS = 60, WARN_SECONDS = 8, HINT_EVERY = 6;
const ACTOR_RANGE = 130;

/** Runs a list of objectives. Missions and side jobs both use it, one at a time. */
export class TaskRunner {
  def: TaskDef | null = null;
  index = 0;
  logic: ObjectiveLogic | null = null;
  vehicle: Vehicle | null = null;
  riders = 0;
  timeLeft: number | null = null;
  lastScore = 0;
  readonly meters: RideMeters;
  private hooks: TaskHooks | null = null;
  private readonly actors = new Map<string, Npc>();
  private readonly extras = new Set<Npc>();
  private away = 0;
  private hintIn = 0;

  constructor(private readonly w: World) { this.meters = new RideMeters(w, this); }

  get active(): boolean { return this.def !== null; }
  get objective(): Objective | null { return this.def?.objectives[this.index] ?? null; }
  get minigameOpen(): boolean { return this.logic instanceof MinigameLogic && this.logic.open; }
  get markers(): readonly MarkerView[] { return this.logic?.markers ?? []; }

  start(def: TaskDef, hooks: TaskHooks, from: Checkpoint | null = null): void {
    this.stop();
    this.def = def; this.hooks = hooks;
    this.meters.reset(def.fragile ?? false);
    if (from) this.restore(from);
    this.begin(from?.index ?? 0);
  }

  /** Clears the task away without any callback. */
  stop(): void {
    this.logic?.dispose(); this.logic = null;
    this.def = null; this.hooks = null; this.index = 0; this.timeLeft = null; this.away = 0;
    if (this.vehicle) { this.vehicle.passengers = Math.max(0, this.vehicle.passengers - this.riders); if (this.vehicle.role === 'task') this.vehicle.role = 'abandoned'; }
    this.riders = 0; this.vehicle = null;
    for (const n of this.actors.values()) this.dismiss(n);
    for (const n of this.extras) this.dismiss(n);
    this.actors.clear(); this.extras.clear();
  }

  step(dt: number): void {
    this.hintIn = Math.max(0, this.hintIn - dt);
    const logic = this.logic;
    if (!logic || this.minigameOpen) return;
    const done = logic.step(dt);
    // A step may have failed or replaced the task.
    if (this.logic !== logic) return;
    if (done) { this.advance(); return; }
    this.meters.step(dt);
    if (this.logic === logic) this.watchVehicle(logic, dt);
    if (this.logic === logic) this.watchTime(dt);
  }

  fail(reason: FailReason): void {
    const hooks = this.hooks;
    if (!hooks) return;
    this.w.dialogue.stop();
    this.stop();
    hooks.onFail(reason);
  }

  // ---- used by objectives

  say(lines: readonly LineDef[], done: () => void): void {
    this.w.dialogue.play(lines.map((l) => ({ who: this.actorDef(l.who).name, text: l.text, voice: voiceId(l.who, l.text.en), actor: this.existingActor(l.who)?.id ?? null, you: l.who === 'you' })), done);
  }

  /** A short reminder that does not repeat every tick. */
  hint(text: Localized): void { if (this.hintIn > 0) return; this.hintIn = HINT_EVERY; this.w.toast(text, 'info'); }
  wear(id: MeterId, amount: number): void { this.meters.wear(id, amount); }
  useMeter(id: MeterId): void { this.meters.use(id); }

  actorDef(id: string): ActorDef {
    const def = this.def?.actors[id];
    if (!def) throw new Error(`Unknown character "${id}" in task "${this.def?.id}"`);
    return def;
  }

  existingActor(id: string): Npc | null { const n = this.actors.get(id); return n && n.id !== 0 ? n : null; }

  /** Where a character stands at a place. Several characters there keep apart. */
  actorPoint(id: string, place: string): Vec3 {
    const at = this.w.places.stand(place), here = this.existingActor(id);
    if (here && distance(here.pose.x, here.pose.z, at.x, at.z) < 14) return here.pose;
    const slot = Object.keys(this.def?.actors ?? {}).indexOf(id), a = slot * 1.9;
    return this.w.places.free(at.x + Math.sin(a) * 1.7, at.z + Math.cos(a) * 1.7, at.y);
  }

  /** The character at a place, created when the player comes near. */
  actor(id: string, place: string): Npc | null {
    const here = this.existingActor(id), at = this.w.places.stand(place), p = this.w.player.pos;
    if (here && distance(here.pose.x, here.pose.z, at.x, at.z) < 16) return here;
    if (distance(p.x, p.z, at.x, at.z) > ACTOR_RANGE) return null;
    return this.actorAt(id, this.actorPoint(id, place));
  }

  actorAt(id: string, at: Vec3): Npc {
    const here = this.existingActor(id);
    if (here && distance(here.pose.x, here.pose.z, at.x, at.z) < 16) return here;
    if (here) this.dismiss(here);
    const n = this.spawn(this.actorDef(id).char, at);
    this.actors.set(id, n);
    return n;
  }

  extra(char: CharacterId, at: Vec3): Npc { const n = this.spawn(char, at); this.extras.add(n); return n; }
  removeExtra(n: Npc): void { this.extras.delete(n); this.w.people.remove(n); }

  /** Lets a task character walk off, or removes them when nobody is looking. */
  dismiss(n: Npc): void {
    this.extras.delete(n);
    if (n.id === 0) return;
    if (!n.visible || !this.w.inSight(n.pose.x, n.pose.y, n.pose.z)) { this.w.people.remove(n); return; }
    if (n.state === 'actor') n.state = 'walk';
    n.home = 'walk'; n.edge = null; n.tx = n.pose.x; n.tz = n.pose.z;
  }

  spawnVehicle(type: VehicleId, place: string): Vehicle {
    const at = vehicleSpot(this.w, place, type, this.nextStop());
    return this.adopt({ type, ...at, health: 1, fuel: 1, loaded: 0, paint: this.w.rng.int(5), variant: this.w.rng.int(64) });
  }

  /** Where the objective after this one leads, so that a vehicle can face that way. */
  private nextStop(): Vec3 | null {
    const o = this.def?.objectives[this.index + 1];
    if (!o) return null;
    const places = 'route' in o ? o.route.slice(1) : 'stops' in o ? o.stops.map((s) => s.place) : 'places' in o ? o.places : 'place' in o ? [o.place] : [];
    const here = this.def?.objectives[this.index], from = here && 'place' in here ? here.place : null;
    const to = places.find((p) => p !== from);
    return to === undefined ? null : this.w.city.placeRoadside(to);
  }

  // ---- events from other modules

  onImpact(v: Vehicle, dv: number): void { if (v === this.vehicle || v.id === this.w.player.view.vehicleId) this.meters.impact(v, dv); }
  onKnockdown(): void { this.meters.wear('safety', 0.4); }
  onPassedOut(): void { this.fail('health'); }
  onBusted(): void {
    if (this.objective?.failOnBust) { this.fail('busted'); return; }
    const v = this.vehicle;
    if (!v) return;
    // On a wide street: nobody should have to reverse out of the lane at the station.
    const at = vehicleSpot(this.w, 'police', v.type, this.logic?.target ?? null, true);
    this.w.vehicles.place(v, at.x, at.y, at.z, at.yaw);
  }

  onMinigame(kind: MinigameKind, success: boolean, score: number): void { if (this.logic instanceof MinigameLogic) this.logic.result(kind, success, score); }
  onPhoto(): string | null { return this.logic instanceof PhotoLogic ? this.logic.capture() : null; }

  // ---- flow

  private spawn(char: CharacterId, at: Vec3): Npc {
    this.w.people.makeRoom();
    const p = this.w.player.pos;
    return this.w.people.spawn(char, at.x, at.y, at.z, Math.atan2(p.x - at.x, p.z - at.z), 'actor');
  }

  private begin(index: number): void {
    const def = this.def, o = def?.objectives[index];
    if (!def || !o) throw new Error(`Task "${def?.id}" has no objective ${index}`);
    this.index = index; this.away = 0;
    this.logic = createLogic(this, this.w, o);
    this.logic.start();
    this.timeLeft = o.time === undefined ? null : o.time * this.w.scale.time;
    if (o.type === 'checkpoints' && o.maxKmh !== undefined) this.meters.use('safety');
    if (o.onStart) this.apply(o.onStart);
    if (o.lines) this.say(o.lines, () => undefined);
    this.hooks?.onCheckpoint?.(this.capture());
  }

  private advance(): void {
    const def = this.def, o = this.objective, hooks = this.hooks;
    if (!def || !o || !hooks) return;
    this.logic?.dispose(); this.logic = null;
    if (o.onDone) this.apply(o.onDone);
    if (this.index + 1 < def.objectives.length) { this.begin(this.index + 1); return; }
    // The vehicle stays set during onDone so that a mission can hand it over.
    hooks.onDone();
    if (this.def === def) this.stop();
  }

  private apply(e: Effects): void {
    if (e.weather !== undefined) this.w.clock.forceWeather(e.weather);
    if (e.outage !== undefined) this.w.clock.forceOutage(e.outage);
    if (e.fireworks) this.w.activities.fireworks(14);
    if (e.minutes) this.w.clock.advance(e.minutes);
  }

  private capture(): Checkpoint {
    const p = this.w.player.pos, v = this.vehicle;
    return {
      index: this.index, x: p.x, y: p.y, z: p.z, yaw: p.yaw, driving: v !== null && this.w.player.view.vehicleId === v.id,
      vehicle: v && { type: v.type, x: v.pose.x, y: v.pose.y, z: v.pose.z, yaw: v.pose.yaw, health: Math.max(0.35, v.health), fuel: Math.max(0.4, v.fuel), loaded: v.loaded, paint: v.paint, variant: v.variant },
    };
  }

  private restore(c: Checkpoint): void {
    const p = this.w.player;
    p.driving.leaveNow();
    p.teleport(c.x, c.z, c.yaw, c.y);
    if (!c.vehicle) return;
    const v = this.adopt(c.vehicle);
    if (c.driving) p.driving.takeSeat(v);
  }

  private adopt(r: VehicleRecord): Vehicle {
    const old = this.vehicle;
    if (old?.role === 'task') old.role = 'abandoned';
    this.w.traffic.makeRoom();
    const v = this.w.vehicles.spawn(r.type, r.x, r.y, r.z, r.yaw, 'task');
    v.health = r.health; v.fuel = r.fuel; v.loaded = r.loaded; v.paint = r.paint; v.variant = r.variant; v.taken = true;
    this.vehicle = v;
    return v;
  }

  private watchVehicle(logic: ObjectiveLogic, dt: number): void {
    const v = this.vehicle;
    if (!v) return;
    if (v.id === 0 || v.health <= 0) { this.fail('vehicle'); return; }
    if (!logic.needsVehicle || this.w.player.view.vehicleId === v.id) { this.away = 0; return; }
    const p = this.w.player.pos;
    this.away = distance(p.x, p.z, v.pose.x, v.pose.z) > ABANDON_RANGE ? this.away + dt : 0;
    if (this.away > WARN_SECONDS) this.hint(TEXT.returnToVehicle);
    if (this.away > ABANDON_SECONDS) this.fail('abandoned');
  }

  private watchTime(dt: number): void {
    if (this.timeLeft === null || this.w.dialogue.active) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) this.fail('time');
  }
}
