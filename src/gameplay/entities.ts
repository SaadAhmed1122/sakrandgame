import { makePose } from '../core/contracts';
import type { AnimId, CarryId, CharacterId, NpcView, PlayerView, Pose, RoadEdge, VehicleId, VehicleView } from '../core/contracts';
import { VEHICLES, type VehicleSpec } from '../data/balance';
import type { VehicleBody } from '../engine/vehicleBody';

export type VehicleRole = 'traffic' | 'parked' | 'police' | 'roadblock' | 'task' | 'owned' | 'abandoned';
export interface Controls { throttle: number; brake: number; steer: number; handbrake: boolean }

/** Position of a kinematic car on the road graph: a straight lane part, then a curve into the next edge. */
export interface LaneState {
  edge: RoadEdge | null; next: RoadEdge | null;
  /** True while on the curve between `edge` and `next`. */
  turning: boolean;
  s: number; length: number;
  ax: number; ay: number; az: number; bx: number; by: number; bz: number; cx: number; cz: number;
  /** Trim at the end of the current edge where the next curve starts. */
  trim: number; turnSpeed: number;
  offset: number; offsetGoal: number;
  /** Metres left to drive before returning to the lane after passing an obstacle. */
  bypass: number;
  /** Decaying pose error after a car rejoins its lane. */
  ex: number; ez: number; eyaw: number;
  waiting: number; blocked: number; blockedByPlayer: boolean; cruise: number; junction: number; pause: number; hornCooldown: number;
}

export const makeLane = (): LaneState => ({
  edge: null, next: null, turning: false, s: 0, length: 0,
  ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, cx: 0, cz: 0, trim: 0, turnSpeed: 5,
  offset: 0, offsetGoal: 0, bypass: 0, ex: 0, ez: 0, eyaw: 0,
  waiting: 0, blocked: 0, blockedByPlayer: false, cruise: 8, junction: -1, pause: 0, hornCooldown: 0,
});

export class Vehicle implements VehicleView {
  id = 0; type: VehicleId = 'sedan'; paint = 0; variant = 0;
  pose: Pose = makePose(); trailer: Pose | null = null; loaded = 0;
  speed = 0; steer = 0; wheelSpin = 0; swayPitch = 0; swayRoll = 0;
  lights = false; braking = false; beacon = false; horn = false;
  health = 1; driver: CharacterId | null = null; passengers = 0; parked = false;

  role: VehicleRole = 'traffic';
  spec: VehicleSpec = VEHICLES.sedan;
  body: VehicleBody | null = null;
  readonly controls: Controls = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  readonly lane: LaneState = makeLane();
  fuel = 1;
  /** Key of the owned-garage entry, when it belongs to the player. */
  owned: string | null = null;
  /** Index of the parked spot this vehicle occupies, or -1. */
  spot = -1;
  /** Seconds without getting anywhere, whatever the reason. */
  stalled = 0;
  restTime = 0; hitCooldown = 0; hornTime = 0; honked = false; age = 0;
  /** Set once the player has driven it: it is no longer counted as a new theft. */
  taken = false;
}

export type NpcState = 'walk' | 'stand' | 'talk' | 'sit' | 'dodge' | 'panic' | 'down' | 'getup' | 'actor' | 'officer' | 'chat' | 'busy';

export class Npc implements NpcView {
  id = 0; char: CharacterId = 'man_a'; cloth = 0;
  pose: Pose = makePose(); anim: AnimId = 'idle'; animRate = 1; visible = true; carrying: CarryId | null = null;

  state: NpcState = 'walk';
  /** State to return to after a dodge, panic or fall. */
  home: NpcState = 'walk';
  time = 0; speed = 1.3; cruise = 1.3;
  edge: RoadEdge | null = null; side = 1;
  tx = 0; tz = 0; vx = 0; vz = 0;
  hx = 0; hz = 0; hyaw = 0;
  stuck = 0; anchor = -1; partner: Npc | null = null; seatHeight = 0; dodgeCooldown = 0;
  /** Seconds left of waving hello, and the time before which this person greets nobody else. */
  greet = 0; social = 0;
}

export class PlayerEntity implements PlayerView {
  readonly id = 0; char: CharacterId = 'player'; cloth = 0;
  pose: Pose = makePose(); anim: AnimId = 'idle'; animRate = 1; visible = true; carrying: CarryId | null = null;
  vehicleId: number | null = null; stamina = 1; health = 1; onFoot = true;
}

export function setPose(p: Pose, x: number, y: number, z: number, yaw: number): void {
  p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.yaw = p.pyaw = yaw;
  p.pitch = p.ppitch = 0; p.roll = p.proll = 0;
}

/** Must run once per tick before anything moves. */
export function keepPrevious(p: Pose): void {
  p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw; p.ppitch = p.pitch; p.proll = p.roll;
}
