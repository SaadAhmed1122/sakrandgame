import { TICK } from '../core/contracts';
import type { Bus, CityService, CollisionService, Difficulty, GameEvents, InputFrame, Intents, Localized, RoadGraphService, Settings, SimDeps } from '../core/contracts';
import { DIFFICULTY } from '../data/balance';
import type { Activities } from './activities';
import type { Calls } from './calls';
import type { WorldClock } from './clock';
import type { Collectibles } from './collectibles';
import type { Dialogue } from './dialogue';
import type { Economy } from './economy';
import type { MissionManager } from './missionManager';
import type { Gossip } from './gossip';
import type { People } from './people';
import type { Interactions } from './interactions';
import type { Places } from './places';
import type { Player } from './player';
import type { Police } from './police';
import type { Progress } from './progress';
import { Rng } from './random';
import type { StreetLife } from './streetLife';
import type { StreetTalk } from './streetTalk';
import type { TaskRunner } from './taskRunner';
import type { Traffic } from './traffic';
import type { Vehicles } from './vehicles';
import type { Wanted } from './wanted';

/** Everything the gameplay modules share. Built once per game by Simulation, which fills in the modules. */
export class World {
  readonly city: CityService;
  readonly collision: CollisionService;
  readonly roads: RoadGraphService;
  readonly events: Bus<GameEvents>;
  readonly intents: Bus<Intents>;
  readonly density: number;
  /** The language that people speak aloud. */
  readonly voiceLang: () => Settings['voiceLang'];
  readonly rng: Rng;
  difficulty: Difficulty;
  readonly dt = TICK;
  tick = 0;
  /** Simulated seconds since this session began. */
  time = 0;
  input: InputFrame = idleInput();

  clock!: WorldClock; player!: Player; vehicles!: Vehicles; people!: People; traffic!: Traffic;
  wanted!: Wanted; police!: Police; economy!: Economy; progress!: Progress; dialogue!: Dialogue;
  places!: Places; interactions!: Interactions;
  tasks!: TaskRunner; missions!: MissionManager; activities!: Activities; collectibles!: Collectibles;
  street!: StreetTalk; gossip!: Gossip; life!: StreetLife; calls!: Calls;

  private lastId = 0;

  constructor(deps: SimDeps) {
    this.city = deps.city; this.collision = deps.collision; this.roads = deps.roads;
    this.events = deps.events; this.intents = deps.intents;
    this.density = Math.min(1, Math.max(0.2, deps.density));
    this.voiceLang = deps.voiceLang ?? (() => 'ur');
    this.difficulty = deps.difficulty;
    this.rng = new Rng(deps.seed);
  }

  get scale(): { time: number; damage: number; heat: number } { return DIFFICULTY[this.difficulty]; }
  nextId(): number { return ++this.lastId; }
  toast(text: Localized, kind: GameEvents['toast']['kind'] = 'info'): void { this.events.emit('toast', { text, kind }); }

  /** True when something at this point could be noticed by the player: used to hide spawning and recycling. */
  inSight(x: number, y: number, z: number): boolean {
    const p = this.player.pos;
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 30) return true;
    if (d > 230) return false;
    const facing = (dx * Math.sin(this.input.camYaw) + dz * Math.cos(this.input.camYaw)) / d;
    if (facing < 0.45) return false;
    return this.lineOfSight(p.x, p.y + 1.7, p.z, x, y + 1.2, z);
  }

  lineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.5) return true;
    return this.collision.raycast(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - 0.6;
  }
}

export const idleInput = (): InputFrame => ({
  moveX: 0, moveY: 0, throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false, sprint: false, crouch: false,
  jump: false, interact: false, enterExit: false, lights: false, radioNext: false, camYaw: 0,
});
