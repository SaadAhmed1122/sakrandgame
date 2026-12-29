import type { Circle, CommsId, DamageCause, NoiseEvent } from '../../core/battle';
import type { Bus, CityService, CollisionService, Difficulty, GameEvents, RoadGraphService, SimDeps } from '../../core/contracts';
import { Rng } from '../random';
import { COMMS } from '../content/battle';
import { makeFighters } from './fighters';
import { ClosedGround } from './ground';
import type { Arena, Bag, Body, Bots, Combat, Fighter, Loot, Planes, Zone } from './types';

/** How every module is made. The match does not know their classes, so a test can replace any of them. */
export interface Parts {
  bag(): Bag; zone(a: Arena): Zone; loot(a: Arena): Loot; planes(a: Arena): Planes; combat(a: Arena): Combat; body(a: Arena): Body; bots(a: Arena): Bots;
}
export const FIGHTERS = 40, AREA_RADIUS = 650;
/** The first circle lies around one of these and a little beside it. */
export const CENTRES: readonly string[] = ['station', 'bus_stop', 'cinema_chowk', 'shahi_bazaar'];
const JITTER = 120;

/** State and services that all parts of one match share. */
export class Match implements Arena {
  readonly city: CityService; readonly collision: CollisionService; readonly roads: RoadGraphService; readonly events: Bus<GameEvents>;
  readonly rng: Rng; readonly difficulty: Difficulty; readonly fighters: readonly Fighter[]; readonly me: Fighter; readonly byId: ReadonlyMap<number, Fighter>;
  readonly area: Circle; readonly ground: ClosedGround;
  time = 0; tick = 0; over = false;
  zone: Zone; loot: Loot; planes: Planes; combat: Combat; body: Body; bots: Bots;
  private left: number;

  constructor(deps: SimDeps, parts: Parts) {
    this.city = deps.city; this.collision = deps.collision; this.roads = deps.roads; this.events = deps.events; this.difficulty = deps.difficulty;
    this.rng = new Rng(deps.seed); this.ground = new ClosedGround(deps.city.json);
    this.fighters = makeFighters(FIGHTERS, this.rng, () => parts.bag());
    this.me = this.fighters[0]!; this.left = this.fighters.length; this.byId = new Map(this.fighters.map((f) => [f.id, f]));
    this.area = this.pickArea();
    this.zone = parts.zone(this); this.planes = parts.planes(this); this.loot = parts.loot(this); this.combat = parts.combat(this); this.body = parts.body(this); this.bots = parts.bots(this);
    this.loot.spawnAll();
  }

  closed(x: number, z: number, margin = 0): boolean { return this.ground.contains(x, z, margin); }
  closedAlong(x: number, z: number, dx: number, dz: number, max: number): number { return this.ground.along(x, z, dx, dz, max); }
  alive(): number { return this.left; }

  noise(n: Partial<NoiseEvent> & Pick<NoiseEvent, 'kind' | 'x' | 'y' | 'z' | 'reach'>): void {
    const e: NoiseEvent = { by: 0, gun: null, surface: null, gait: null, muffled: false, ...n };
    this.events.emit('noise', e);
    this.bots.hear(e);
  }

  out(who: Fighter, by: Fighter | null, cause: DamageCause, head: boolean): void {
    if (who.mode === 'out' || this.over) return;
    who.rank = this.left--; who.diedAt = this.time; who.health = 0; who.boost = 0; who.mode = 'out'; who.using = null; who.reloading = 0;
    who.by = { id: by?.id ?? 0, cause };
    const killer = by && by !== who ? by : null;
    if (killer) { killer.kills++; if (head) killer.headshots++; }
    this.loot.leave(who);
    const a = who.view.pose, b = killer?.view.pose;
    this.events.emit('killFeed', { by: killer?.name ?? null, who: who.name, cause, head, mine: killer === this.me, me: who === this.me, metres: b ? Math.hypot(a.x - b.x, a.z - b.z) : 0 });
  }

  comms(id: CommsId, by: Fighter): void {
    const p = by.view.pose;
    this.events.emit('comms', { id, by: by.id, name: by.name, text: COMMS[id].man.text });
    this.noise({ kind: 'comms', x: p.x, y: p.y + 1.6, z: p.z, by: by.id, reach: 45 });
  }

  private pickArea(): Circle {
    const p = this.city.placePosition(this.rng.pick(CENTRES));
    return { x: p.x + this.rng.range(-JITTER, JITTER), z: p.z + this.rng.range(-JITTER, JITTER), r: AREA_RADIUS };
  }
}
