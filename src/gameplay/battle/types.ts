import type { BagView, BattleEvents, Circle, CloudView, CommsId, CrateView, DamageCause, FighterCommand, FighterView, GunId, HealId, ItemId, LootView, NoiseEvent, PlaneView, ThrowId, ThrownView, ZoneView } from '../../core/battle';
import type { Bus, CityService, CollisionService, Difficulty, GameEvents, RoadGraphService, Vec3 } from '../../core/contracts';
import type { Rng } from '../random';

/**
 * Borders inside the battle. Every module gets the Arena and talks to the others only through these interfaces.
 * No Three.js, no DOM, no Math.random and no clock time: the same seed and commands must give the same match.
 */
export type FighterMode = 'plane' | 'fall' | 'chute' | 'ground' | 'out';

export interface Fighter {
  readonly id: number; readonly name: string; readonly bot: boolean;
  /** Drawn as it is. FighterBody sets the pose, anim, gun, armour and chute. */ readonly view: FighterView;
  /** Written by the player's input or by the bot before the step. */ readonly cmd: FighterCommand;
  mode: FighterMode; vy: number; grounded: boolean; crouched: boolean; /** Speed over ground, m/s. */ speed: number;
  health: number; boost: number; readonly bag: Bag;
  ads: number; /** 0..1, how far the sight is up. */
  spread: number; kickYaw: number; kickPitch: number; reloading: number; using: { id: HealId; done: number } | null; stunned: number;
  kills: number; damage: number; headshots: number; lastHurt: number; /** Match time, -1e9 before the first. */
  rank: number; diedAt: number; by: { id: number; cause: DamageCause } | null;
}

/** The bag of one fighter. Rules of space and swapping live here. */
export interface Bag extends BagView {
  count(id: ItemId): number;
  /** How many of these fit. Guns and gear always fit when they replace something. */ fits(id: ItemId, count: number): number;
  /** Takes what fits; gives back what had to be put down for it (the old gun, worse armour) and what did not fit. */ add(id: ItemId, count: number, state?: LootState): { taken: number; dropped: Drop[] };
  /** Removes up to count and says how many. */ remove(id: ItemId, count: number): number;
  dropGun(slot: 0 | 1 | 2): Drop[];
  /** Everything, for the crate that stays behind. */ empty(): Drop[];
  /** Bots and the player's quick pick-up: is this better than what is there? */ wants(id: ItemId): boolean;
}
/** Remembered about a thing on the ground: rounds in a gun, wear of armour. */
export interface LootState { mag?: number; left?: number }
export interface Drop { id: ItemId; count: number; state?: LootState }

export interface Zone { readonly view: ZoneView; step(dt: number): void; outside(x: number, z: number): boolean; /** Metres to the edge of the blue circle, negative inside. */ beyond(x: number, z: number): number; damagePerSecond(x: number, z: number): number }
export interface Loot {
  readonly crates: readonly CrateView[];
  spawnAll(): void;
  /** Reused array, nearest first. */ near(x: number, y: number, z: number, reach: number): readonly LootView[];
  /** For bots: best guesses where to look. */ spotsAround(x: number, z: number, reach: number): readonly LootView[];
  /** Null when it is gone, too far or behind a wall. Puts back what the bag gave up. */ take(id: number, who: Fighter): boolean;
  put(drops: readonly Drop[], x: number, y: number, z: number): void;
  /** The box that a fighter leaves behind. */ leave(who: Fighter): void;
  /** A supply crate opens where it lands. */ supply(x: number, z: number): void;
  step(dt: number): void;
}
export interface Planes { readonly view: readonly PlaneView[]; /** The aeroplane that brings the fighters. */ readonly route: { from: Vec3; to: Vec3; speed: number; start: number }; step(dt: number): void }
export interface Combat {
  readonly thrown: readonly ThrownView[]; readonly clouds: readonly CloudView[];
  /** Weapons, healing, throwing and boost of one fighter. */ act(f: Fighter, dt: number): void;
  /** Bullets and grenades in the air, after everyone has moved. */ step(dt: number): void;
  hurt(who: Fighter, amount: number, cause: DamageCause, by: Fighter | null, head?: boolean, from?: { x: number; z: number }): void;
  /** Smoke hides people: bots ask before they see. */ hidden(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}
export interface Body { /** Walking, jumping, climbing, falling, the parachute, swimming depth, footsteps. */ step(f: Fighter, dt: number): void; place(f: Fighter, x: number, y: number, z: number, yaw: number): void }
export interface Bots { /** Writes the command of every bot. */ step(dt: number): void; hear(n: NoiseEvent): void }

export interface Arena {
  readonly city: CityService; readonly collision: CollisionService; readonly roads: RoadGraphService;
  readonly events: Bus<GameEvents>; readonly rng: Rng; readonly difficulty: Difficulty;
  /** Seconds since the match began. */ time: number; tick: number;
  readonly fighters: readonly Fighter[]; readonly me: Fighter; readonly byId: ReadonlyMap<number, Fighter>;
  readonly area: Circle; // the first circle: the match never leaves it by much
  zone: Zone; loot: Loot; planes: Planes; combat: Combat; body: Body; bots: Bots;
  /** Courtyards of shrines and mosques: nobody enters, nothing lies there, bullets stop at the edge. */ closed(x: number, z: number, margin?: number): boolean;
  /** Metres along a level line (dx, dz of length 1) until it enters a courtyard, or max. */ closedAlong(x: number, z: number, dx: number, dz: number, max: number): number;
  /** Emits the event and lets the bots hear it. */ noise(n: Partial<NoiseEvent> & Pick<NoiseEvent, 'kind' | 'x' | 'y' | 'z' | 'reach'>): void;
  alive(): number;
  /** Called by Combat when health runs out: rank, crate, feed, end of the match. */ out(who: Fighter, by: Fighter | null, cause: DamageCause, head: boolean): void;
  comms(id: CommsId, by: Fighter): void;
}
export type { BattleEvents, GunId, ThrowId };
