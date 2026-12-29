import { BOT_NATURE, BOT_SKILL, type BotNature, type BotSkill, type NatureId } from '../../../data/battleBots';
import type { Rng } from '../../random';
import type { Arena, Fighter } from '../types';
import { newWay, WalkGrid, type Way } from './grid';
import { Streets } from './streets';

/** What it is busy with. Tests and the lists of the developers read it, nothing in the game does. */
export type Task = 'air' | 'loot' | 'circle' | 'roam' | 'hold' | 'fight' | 'search' | 'flee' | 'listen' | 'heal';
/** How the legs move: along the planned way, sideways while aiming, or not at all. */
export type Legs = 'way' | 'strafe' | 'stand';

/** The way to a goal. */
export interface Travel {
  active: boolean; gx: number; gz: number; /** Give up without a way. */ failed: boolean; arrived: boolean;
  /** Has to be searched again. */ stale: boolean;
  readonly way: Way; at: number; readonly nodes: Int32Array; count: number; node: number;
  /** Place and time of the last look whether it gets on, seconds without getting on, and the sidestep out of it. */ lx: number; lz: number; look: number; stuck: number; /** Ways that ended short of the goal. */ dead: number; /** Leaves the roads. */ cross: boolean; /** Searches since, and where that count began. */ plans: number; ox: number; oz: number; /** Coming down from a roof, towards this point. */ down: boolean; dx: number; dz: number; side: number; sideYaw: number;
}

/** What a bot knows about somebody, from its own eyes and ears only. */
export interface Foe {
  who: Fighter | null; /** Seen at the last look. */ visible: boolean; seenAt: number; since: number;
  x: number; y: number; z: number; vx: number; vz: number; /** Height above the feet of the part that shows. */ up: number;
}
export interface Noise { at: number; level: number; x: number; z: number; shot: boolean; handled: boolean }

export interface Brain {
  readonly f: Fighter; readonly i: number; readonly natureId: NatureId; readonly nature: BotNature; readonly skill: BotSkill;
  /** Good and bad days: factor on errors and times. */ readonly luck: number;
  task: Task; legs: Legs; next: number; sprint: boolean; crouch: boolean;
  // flight
  jumpAt: number; tx: number; tz: number;
  // way
  readonly travel: Travel;
  // senses
  readonly foe: Foe; readonly judged: { id: number; until: number; spares: boolean }; readonly ear: Noise; /** Where it looks while nobody is there, and until when. */ look: number; glance: number; glanceAt: number; turnTo: number; turnUntil: number; scan: number; health: number; hurtAt: number;
  // fighting
  modeUntil: number; strafe: number; ahead: number; coverX: number; coverZ: number; covered: boolean; hiding: boolean; peekX: number; peekZ: number; coverTry: number; /** Not again behind a wall before this. */ coverAgain: number; pushes: boolean; /** Leaves this one alone as long as it is not hurt. */ spares: boolean; waitUntil: number; avoid: number;
  // shooting
  fireAt: number; rest: number; burst: number; pull: number; mag: number; ex: number; ey: number; wx: number; wy: number; aimedAt: number; swapAt: number; clear: boolean; side: number; wantYaw: number; wantPitch: number; onTarget: boolean;
  // throwing
  toss: 0 | 1 | 2; tossAt: number; tossYaw: number; tossPitch: number; tossEnd: number;
  // looting
  lootId: number; lootUntil: number; lootTries: number; readonly refused: Int32Array; refusedAt: number; crateId: number; lastCrate: number; landedAt: number; done: boolean;
  // staying
  stayUntil: number; circleX: number; circleZ: number; circleR: number;
  // talking
  spokeAt: number; kills: number;
}

/** Everything that the parts of the bots share. */
export interface Mind { readonly a: Arena; readonly rng: Rng; readonly grid: WalkGrid; readonly streets: Streets; readonly brains: readonly Brain[]; /** Rays left in this tick. */ rays: number; /** Searches for a way left in this tick. */ searches: number }

const NATURES = Object.keys(BOT_NATURE) as NatureId[];

export function newMind(a: Arena, rng: Rng, driven: readonly Fighter[]): Mind {
  const natures = deal(driven.length, rng);
  return { a, rng, grid: new WalkGrid(a), streets: new Streets(a), brains: driven.map((f, i) => newBrain(a, rng, f, i, natures[i])), rays: 0, searches: 0 };
}

/** As many of each character as their weights say, in a mixed order. */
function deal(n: number, rng: Rng): NatureId[] {
  const pack = NATURES.flatMap((id) => Array<NatureId>(BOT_NATURE[id].weight).fill(id)), out = Array.from({ length: n }, (_, i) => pack[i % pack.length]);
  for (let i = n - 1; i > 0; i--) { const j = rng.int(i + 1), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}

function newBrain(a: Arena, rng: Rng, f: Fighter, i: number, natureId: NatureId): Brain {
  return {
    f, i, natureId, nature: BOT_NATURE[natureId], skill: BOT_SKILL[a.difficulty], luck: rng.range(0.8, 1.25),
    task: 'air', legs: 'stand', next: 0, sprint: false, crouch: false, jumpAt: Infinity, tx: a.area.x, tz: a.area.z,
    travel: { active: false, gx: 0, gz: 0, failed: false, arrived: false, stale: false, way: newWay(), at: 0, nodes: new Int32Array(48), count: 0, node: 0, lx: 0, lz: 0, look: 0, stuck: 0, dead: 0, cross: false, plans: 0, ox: 0, oz: 0, down: false, dx: 0, dz: 0, side: 0, sideYaw: 0 },
    foe: { who: null, visible: false, seenAt: -1e9, since: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, up: 1.1 }, judged: { id: 0, until: 0, spares: false }, ear: { at: -1e9, level: 0, x: 0, z: 0, shot: false, handled: true },
    look: 0, glance: 0, glanceAt: 0, turnTo: 0, turnUntil: -1, scan: i, health: 100, hurtAt: -1e9,
    modeUntil: 0, strafe: 1, ahead: 0, coverX: 0, coverZ: 0, covered: false, hiding: false, peekX: 0, peekZ: 0, coverTry: 0, coverAgain: 0, pushes: false, spares: false, waitUntil: 0, avoid: 0,
    fireAt: 0, rest: 0, burst: 0, pull: 0, mag: 0, ex: 0, ey: 0, wx: 0, wy: 0, aimedAt: 0, swapAt: 0, clear: false, side: 0.42, wantYaw: 0, wantPitch: 0, onTarget: false,
    toss: 0, tossAt: -1e9, tossYaw: 0, tossPitch: 0, tossEnd: 0,
    lootId: 0, lootUntil: 0, lootTries: 0, refused: new Int32Array(12), refusedAt: 0, crateId: 0, lastCrate: 0, landedAt: 0, done: false,
    stayUntil: 0, circleX: 0, circleZ: 0, circleR: -1, spokeAt: -1e9, kills: 0,
  };
}
