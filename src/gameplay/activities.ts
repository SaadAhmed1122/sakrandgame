import type { VehicleId } from '../core/contracts';
import { ECONOMY } from '../data/balance';
import { ACTIVITIES, TOWN_STOPS, WORK, type ActivityDef } from './content/activities';
import { FAIL, TEXT, type FailReason } from './content/text';
import { distance } from './geometry';
import { isRecord } from './guards';
import type { Objective } from './missionTypes';
import { lengthOf, routeThrough } from './routes';
import type { TaskDef } from './taskRunner';
import type { World } from './world';

const NEXT_FARE_SECONDS = 2.5, LEFT_SECONDS = 12;
const SILVER = 1.2, BRONZE = 1.5;
/** Friends keep most of the traffic off the course. */
const RACE_TRAFFIC = 0.35;
const FARE_VEHICLES: readonly VehicleId[] = ['rickshaw', 'chingchi', 'sedan', 'hatchback', 'van'];
const FARE_RANGE = { min: 250, max: 3_500 };

/** Side jobs around town. Each one runs on the same task runner as the story. */
export class Activities {
  active: ActivityDef | null = null;
  /** Best race times in seconds. */
  readonly best: Record<string, number> = {};
  private elapsed = 0;
  private metres = 0;
  private outside = 0;
  private nextFare = 0;
  private rockets = 0;
  private rocketIn = 0;

  constructor(private readonly w: World) {}

  /** `called`: the work came by phone, so a driver first has to get to the place. */
  start(id: string, called = false): void {
    const def = ACTIVITIES.find((a) => a.id === id);
    if (!def) throw new Error(`Unknown activity "${id}"`);
    if (this.w.tasks.active) { this.w.toast(TEXT.busy, 'info'); return; }
    this.nextFare = 0;
    this.launch(def, called);
  }

  /** Ends a side job without payment. */
  cancel(): void {
    this.nextFare = 0;
    if (!this.active) return;
    this.over();
    this.w.dialogue.stop();
    this.w.tasks.stop();
    this.w.toast(TEXT.jobOver, 'info');
  }

  step(dt: number): void {
    this.stepFireworks(dt);
    const riding = this.w.player.view.vehicleId !== null;
    if (this.nextFare > 0) {
      this.nextFare -= dt;
      if (!riding || this.w.tasks.active) this.nextFare = 0;
      else if (this.nextFare <= 0) { const fare = ACTIVITIES.find((a) => a.kind === 'fare'); if (fare) this.launch(fare); }
    }
    if (!this.active || this.w.tasks.objective?.type === 'enter_vehicle') return;
    this.elapsed += dt;
    // Jobs in the player's own vehicle end when the player walks away from it.
    const driving = this.active.kind !== 'fishing' && this.active.kind !== 'cricket';
    this.outside = driving && !riding && this.w.tasks.vehicle === null ? this.outside + dt : 0;
    if (this.outside > LEFT_SECONDS) this.cancel();
  }

  fireworks(count: number): void { this.rockets = count; this.rocketIn = 0; }

  /** Seconds of the running race, for the HUD. */
  get score(): number | null { return this.active?.kind === 'race' ? this.elapsed : null; }

  save(): unknown { return { best: { ...this.best } }; }
  load(data: unknown): void {
    for (const k of Object.keys(this.best)) delete this.best[k];
    const best = isRecord(data) ? data['best'] : null;
    if (!isRecord(best)) return;
    for (const a of ACTIVITIES) { const v = best[a.id]; if (typeof v === 'number' && v > 0) this.best[a.id] = v; }
  }

  private launch(def: ActivityDef, called = false): void {
    const task = this.build(def, called && def.kind !== 'cane' ? [{ type: 'drive_to', place: def.place, radius: 16, text: WORK.goThere }] : []);
    this.active = def; this.elapsed = 0; this.outside = 0;
    if (def.kind === 'race') this.w.traffic.share = RACE_TRAFFIC;
    this.w.tasks.start(task, { onDone: () => this.finish(def), onFail: (r) => this.onFail(r) });
    // The player already pressed the key at the spot: no second press.
    if (def.kind === 'fishing' || def.kind === 'cricket') this.w.tasks.logic?.interact();
  }

  private build(def: ActivityDef, trip: Objective[]): TaskDef {
    const make = (objectives: Objective[], minLoad?: number): TaskDef => ({ id: def.id, title: def.title, actors: {}, objectives, ...(minLoad === undefined ? {} : { minLoad }) });
    switch (def.kind) {
      case 'fare': return make([...this.ride(def.place, 'rickshaw', FARE_VEHICLES), this.fare(def.place)]);
      case 'courier': { const to = this.pickStop(def.place); return make([...this.arrive(def.place, trip), { type: 'deliver', places: [to], cargo: 'parcel', time: 60 + this.metres / 6, text: WORK.courier }]); }
      case 'race': return make([...this.arrive(def.place, trip), this.race(def)]);
      case 'fishing': return make([{ type: 'minigame', kind: 'fishing', place: def.place, target: 1, seconds: 60, anyScore: true, text: WORK.fishing }]);
      case 'cricket': return make([{ type: 'minigame', kind: 'cricket', place: def.place, target: 1, seconds: 90, anyScore: true, text: WORK.cricket }]);
      case 'cane': return make([
        { type: 'enter_vehicle', vehicle: 'tractor_trolley', place: def.place, loaded: true, text: WORK.getIn },
        { type: 'drive_to', place: 'sugar_mill', radius: 14, text: WORK.haul },
      ], 0.2);
    }
  }

  /** A loan vehicle, unless the player already drives something suitable. */
  private ride(place: string, type: VehicleId, allowed: readonly VehicleId[] | null = null): Objective[] {
    const v = this.w.player.vehicle;
    return v && (!allowed || allowed.includes(v.type)) ? [] : [{ type: 'enter_vehicle', vehicle: type, place, text: WORK.getIn }];
  }

  /** Someone already driving goes there in their own vehicle; anyone else finds a loan motorbike waiting there. */
  private arrive(place: string, trip: Objective[]): Objective[] { return this.w.player.vehicle ? trip : this.ride(place, 'motorbike'); }

  private fare(place: string): Objective {
    const from = this.w.player.vehicle ? this.nearestStop() : place, to = this.pickStop(from), count = 1 + this.w.rng.int(2);
    return { type: 'escort', text: WORK.fare, stops: [{ kind: 'pickup', place: from, count }, { kind: 'drop', place: to, count }] };
  }

  private race(def: ActivityDef): Objective {
    const route = def.route, gates = def.gates;
    if (!route || !gates) throw new Error(`Race "${def.id}" has no route`);
    this.metres = lengthOf(routeThrough(this.w, route));
    return { type: 'checkpoints', route, count: gates, time: this.goldSeconds(def) * BRONZE, text: WORK.race };
  }

  private goldSeconds(def: ActivityDef): number { return this.metres / ((def.goldKmh ?? 40) / 3.6); }

  private nearestStop(): string {
    const p = this.w.player.pos;
    let best = TOWN_STOPS[0]!, dist = Infinity;
    for (const id of TOWN_STOPS) { const at = this.w.city.placeRoadside(id), d = distance(at.x, at.z, p.x, p.z); if (d < dist) { dist = d; best = id; } }
    return best;
  }

  /** A random stop at a sensible driving distance. Also sets `metres`. */
  private pickStop(from: string): string {
    const first = this.w.rng.int(TOWN_STOPS.length);
    for (let i = 0; i < TOWN_STOPS.length; i++) {
      const to = TOWN_STOPS[(first + i) % TOWN_STOPS.length]!;
      if (to === from) continue;
      const path = this.w.roads.findPath(this.w.city.placeRoadside(from), this.w.city.placeRoadside(to));
      this.metres = lengthOf(path);
      if (path.length > 0 && this.metres > FARE_RANGE.min && this.metres < FARE_RANGE.max) return to;
    }
    throw new Error(`No stop can be reached from "${from}"`);
  }

  private finish(def: ActivityDef): void {
    const stats = this.w.progress, km = this.metres / 1000;
    this.over();
    let reward = 0, score = 0;
    switch (def.kind) {
      case 'fare':
        reward = ECONOMY.fareBase + ECONOMY.farePerKm * km + ECONOMY.fareTip * this.w.tasks.meters.value('comfort');
        stats.add('fares'); this.nextFare = NEXT_FARE_SECONDS;
        break;
      case 'courier': reward = ECONOMY.courierBase + ECONOMY.courierPerKm * km; stats.add('courier'); break;
      case 'cane': score = this.w.tasks.vehicle?.loaded ?? 0; reward = ECONOMY.caneLoad * score; stats.add('cane_loads'); break;
      case 'race': score = this.elapsed; reward = this.medal(def); break;
      case 'fishing':
        score = Math.round(this.w.tasks.lastScore);
        if (score > 0) { reward = Math.min(ECONOMY.fishMax, Math.max(ECONOMY.fishMin, score)); stats.add('fish'); stats.max('best_fish', reward); stats.add('best_fish', 0); }
        break;
      case 'cricket': score = Math.max(0, Math.round(this.w.tasks.lastScore)); reward = ECONOMY.cricketRun * score; stats.add('runs', score); break;
    }
    reward = Math.round(reward);
    this.w.economy.earn(reward);
    stats.add('jobs');
    this.w.events.emit('activityFinished', { id: def.id, score, reward });
  }

  private medal(def: ActivityDef): number {
    const gold = this.goldSeconds(def) * this.w.scale.time, place = this.elapsed <= gold ? 0 : this.elapsed <= gold * SILVER ? 1 : 2;
    const before = this.best[def.id];
    if (before === undefined || this.elapsed < before) this.best[def.id] = this.elapsed;
    if (place === 0) this.w.progress.add('races_won');
    this.w.toast([WORK.gold, WORK.silver, WORK.bronze][place]!, 'good');
    return ECONOMY.race[place]!;
  }

  private over(): void { this.active = null; this.w.traffic.share = 1; }

  private onFail(reason: FailReason): void {
    this.over();
    this.w.toast(FAIL[reason], 'bad');
  }

  private stepFireworks(dt: number): void {
    if (this.rockets <= 0) return;
    this.rocketIn -= dt;
    if (this.rocketIn > 0) return;
    const rng = this.w.rng, p = this.w.player.pos, a = rng.range(0, Math.PI * 2), r = rng.range(25, 70);
    this.rockets--; this.rocketIn = rng.range(0.5, 1.4);
    this.w.events.emit('fireworks', { x: p.x + Math.sin(a) * r, y: p.y + rng.range(35, 55), z: p.z + Math.cos(a) * r });
  }
}
