import type { HudSnapshot, Localized, MarkerView, MissionSnapshot, Vec3 } from '../core/contracts';
import { KMH } from '../data/balance';
import { TEXT } from './content/text';
import { distance } from './geometry';
import type { World } from './world';

const REROUTE_TICKS = 60, REROUTE_MOVE = 12, ARRIVED = 14;
const NO_ROUTE: readonly Vec3[] = [];

/** Fills the snapshot that the screen reads, and the list of markers. */
export class Hud {
  readonly markers: MarkerView[] = [];
  readonly view: HudSnapshot = {
    money: 0, stars: 0, evading: false, district: null, health: 1, stamina: 1, prompt: null, vehicle: null, mission: null, route: NO_ROUTE, target: null, activity: null, busted: 0,
  };
  private waypoint: MarkerView | null = null;
  private waypointFirst = false;
  private chosenDuring: unknown = null;
  private readonly prompt: { action: 'interact' | 'enterExit'; text: Localized } = { action: 'interact', text: TEXT.talk };
  private readonly vehicle: NonNullable<HudSnapshot['vehicle']> = { type: 'motorbike', kmh: 0, rpm: 0, fuel: 1, health: 1, radio: 0 };
  private readonly mission: MissionSnapshot = { id: '', title: TEXT.start, objective: TEXT.start, step: 0, steps: 0, timeLeft: null, progress: null, meter: null };
  private readonly activity: NonNullable<HudSnapshot['activity']> = { id: '', title: TEXT.start, timeLeft: null, score: null };
  private readonly goal: Vec3 = { x: NaN, y: 0, z: 0 };
  private readonly from: Vec3 = { x: NaN, y: 0, z: 0 };
  private routedAt = -REROUTE_TICKS;

  constructor(private readonly w: World) {}

  setWaypoint(at: { x: number; z: number } | null): void {
    this.waypoint = at && { id: 'waypoint', kind: 'waypoint', x: at.x, y: this.w.city.groundHeight(at.x, at.z), z: at.z, radius: 2.5, prop: null, label: '' };
    // A place chosen now matters more than the present objective, until that changes.
    this.chosenDuring = this.w.tasks.logic;
    this.waypointFirst = at !== null;
    this.routedAt = this.w.tick - REROUTE_TICKS;
    // The map is open while the game stands still, and shows the new route at once.
    this.fillRoute(); this.fillMarkers();
  }

  step(): void {
    const w = this.w, h = this.view, p = w.player;
    h.money = w.economy.money; h.stars = w.wanted.stars; h.evading = w.wanted.evading; h.busted = w.wanted.bust;
    h.health = p.view.health; h.stamina = p.view.stamina;
    if (w.tick % 30 === 0) this.findDistrict();
    if (this.waypoint && distance(p.pos.x, p.pos.z, this.waypoint.x, this.waypoint.z) < ARRIVED) this.waypoint = null;
    h.prompt = this.findPrompt();
    this.fillVehicle(); this.fillTask(); this.fillRoute(); this.fillMarkers();
  }

  private findDistrict(): void {
    const p = this.w.player.pos, id = this.w.city.districtAt(p.x, p.z);
    if (id === this.view.district) return;
    this.view.district = id;
    if (id) this.w.events.emit('districtEntered', { id, name: this.w.city.json.districts.find((d) => d.id === id)?.name ?? id });
  }

  private findPrompt(): HudSnapshot['prompt'] {
    const w = this.w, prompt = this.prompt;
    if (w.tasks.minigameOpen || w.wanted.stopped) return null;
    const use = w.tasks.logic?.prompt ?? w.interactions.prompt;
    if (use) { prompt.action = 'interact'; prompt.text = use; return prompt; }
    if (w.player.mode !== 'foot') return null;
    if (!w.player.driving.candidate()) {
      if (!w.street.near) return null;
      prompt.action = 'interact'; prompt.text = TEXT.talk;
      return prompt;
    }
    prompt.action = 'enterExit'; prompt.text = TEXT.enter;
    return prompt;
  }

  private fillVehicle(): void {
    const v = this.w.player.vehicle, out = this.vehicle;
    this.view.vehicle = v ? out : null;
    if (!v) return;
    out.type = v.type; out.kmh = Math.abs(v.speed) * KMH; out.rpm = v.body?.rpm ?? 0; out.fuel = v.fuel; out.health = v.health; out.radio = v.spec.animal ? 0 : this.w.player.driving.radio;
  }

  /** Side jobs also fill `mission`, because that carries their objective, timer and meters. */
  private fillTask(): void {
    const t = this.w.tasks, m = this.mission, o = t.objective, def = t.def, job = this.w.activities.active;
    this.view.mission = def && o ? m : null;
    this.view.activity = job ? this.activity : null;
    if (job) { const a = this.activity; a.id = job.id; a.title = job.title; a.timeLeft = t.timeLeft; a.score = this.w.activities.score; }
    if (!def || !o) return;
    m.id = def.id; m.title = def.title; m.objective = o.text; m.step = t.index; m.steps = def.objectives.length;
    m.timeLeft = t.timeLeft; m.progress = t.logic?.progress ?? null; m.meter = t.meters.shown();
  }

  private fillRoute(): void {
    if (this.w.tasks.logic !== this.chosenDuring) this.waypointFirst = false;
    const task = this.w.tasks.logic?.target ?? null, target = this.waypointFirst && this.waypoint ? this.waypoint : task ?? this.waypoint, h = this.view, p = this.w.player.pos;
    h.target = target;
    if (!target) { h.route = NO_ROUTE; this.goal.x = NaN; return; }
    const moved = !(distance(target.x, target.z, this.goal.x, this.goal.z) < REROUTE_MOVE), since = this.w.tick - this.routedAt;
    if (since < REROUTE_TICKS / 4 || (!moved && (since < REROUTE_TICKS || distance(p.x, p.z, this.from.x, this.from.z) < REROUTE_MOVE))) return;
    this.routedAt = this.w.tick;
    this.goal.x = target.x; this.goal.z = target.z; this.from.x = p.x; this.from.z = p.z;
    h.route = this.w.roads.findPath(p, target);
  }

  private fillMarkers(): void {
    const out = this.markers;
    out.length = 0;
    for (const m of this.w.tasks.markers) out.push(m);
    for (const m of this.w.interactions.markers) out.push(m);
    for (const m of this.w.collectibles.markers) out.push(m);
    if (this.waypoint) out.push(this.waypoint);
  }
}
