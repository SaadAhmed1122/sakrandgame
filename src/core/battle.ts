import type { Localized, NpcView, Pose, Vec3 } from './contracts';

/**
 * Contract of the battle royale mode. Plain data only: the same commands and snapshots can later travel over a network.
 * A match is a simulation of its own (src/gameplay/battle) behind SimulationApi. The story never sees any of this.
 */

export type BattlePhase = 'plane' | 'play' | 'won' | 'lost';

// ---------------------------------------------------------------- things

export const GUN_IDS = ['pistol', 'smg', 'rifle', 'carbine', 'shotgun', 'sniper'] as const;
export type GunId = (typeof GUN_IDS)[number];
export const THROW_IDS = ['frag', 'smoke', 'stun'] as const;
export type ThrowId = (typeof THROW_IDS)[number];
export const HEAL_IDS = ['bandage', 'first_aid', 'med_kit', 'drink', 'chai'] as const;
export type HealId = (typeof HEAL_IDS)[number];
export const AMMO_IDS = ['ammo_light', 'ammo_heavy', 'ammo_shell', 'ammo_long'] as const;
export type AmmoId = (typeof AMMO_IDS)[number];
export const ATTACH_IDS = ['scope2', 'scope4', 'muzzle', 'magazine'] as const;
export type AttachId = (typeof ATTACH_IDS)[number];
export const GEAR_IDS = ['helmet1', 'helmet2', 'helmet3', 'vest1', 'vest2', 'vest3', 'pack1', 'pack2', 'pack3'] as const;
export type GearId = (typeof GEAR_IDS)[number];
export type ItemId = GunId | ThrowId | HealId | AmmoId | AttachId | GearId;
/** What a kill or a hit is put down to. */
export type DamageCause = GunId | ThrowId | 'melee' | 'zone' | 'fall' | 'vehicle';
export type FireMode = 'single' | 'burst' | 'auto';
/** 0 and 1 long guns, 2 pistol, 3 cricket bat, 4 throwable. */
export type SlotIndex = 0 | 1 | 2 | 3 | 4;

export interface GunState { id: GunId; mag: number; mode: FireMode; scope: 'scope2' | 'scope4' | null; muzzle: boolean; magazine: boolean }
export interface Stack { id: ItemId; count: number }
/** Everything one fighter owns. Armour points left are 0..1 of a new piece. */
export interface BagView {
  guns: [GunState | null, GunState | null, GunState | null];
  slot: SlotIndex; throwId: ThrowId | null;
  helmet: { level: 1 | 2 | 3; left: number } | null; vest: { level: 1 | 2 | 3; left: number } | null; pack: 0 | 1 | 2 | 3;
  items: readonly Stack[]; load: number; room: number;
}

// ---------------------------------------------------------------- commands

/** What a fighter wants to do in one tick. Players, bots and later the network all speak this. Edges are true for one tick. */
export interface FighterCommand {
  moveX: number; moveY: number; // relative to yaw, right and forward positive, length at most 1
  yaw: number; pitch: number; // where the weapon points, pitch upwards positive
  sprint: boolean; crouch: boolean; jump: boolean; // jump also leaves the plane, opens the parachute and climbs
  fire: boolean; ads: boolean; // held
  reload: boolean; nextMode: boolean; // edges
  slot: SlotIndex | null; throwId: ThrowId | null;
  use: HealId | null; take: number | null; // loot id
  drop: { id: ItemId; count: number } | { gun: 0 | 1 | 2 } | null;
}

/**
 * The aiming line, shared by the camera and the bullets, so that a shot lands where the crosshair is. It starts beside the head
 * (height above the feet, `side` metres to the right of yaw, less when a wall is there) and runs along yaw and pitch plus the recoil kick.
 */
export const AIM = { stand: 1.55, crouch: 1.05, side: 0.42, wallGap: 0.3 } as const;

/** The battle part of InputFrame: held keys and one-tick edges. */
export interface BattleInput { camPitch: number; fire: boolean; ads: boolean; reload: boolean; nextMode: boolean; heal: boolean; /** The same slot 4 again takes the next kind of throwable. */ slot: SlotIndex | null }
/** What a tap in the bag asks for. */
export type BagAction = { use: HealId } | { take: number } | { drop: { id: ItemId; count: number } } | { dropGun: 0 | 1 | 2 } | { throwId: ThrowId };

// ---------------------------------------------------------------- snapshots

export interface Circle { x: number; z: number; r: number }
export interface ZoneView {
  /** Damage outside of this one. */
  blue: Circle; /** The next safe circle; null after the last phase. */ white: Circle | null;
  phase: number; phases: number; shrinking: boolean; /** Seconds to the start or the end of the shrinking. */ seconds: number; damage: number;
}
export interface LootView { readonly id: number; item: ItemId; count: number; x: number; y: number; z: number; yaw: number }
export interface CrateView { readonly id: number; pose: Pose; kind: 'supply' | 'fallen'; landed: boolean; /** Coloured smoke beacon. */ smoke: boolean; opened: boolean }
export interface PlaneView { pose: Pose; from: Vec3; to: Vec3; carrying: 'people' | 'supply' }
export interface ThrownView { readonly id: number; kind: ThrowId; pose: Pose }
export interface CloudView { readonly id: number; x: number; y: number; z: number; r: number; /** 0..1 */ density: number }
export interface PingView { id: number; x: number; y: number; z: number; kind: CommsId; left: number }

export interface FighterStatus {
  health: number; boost: number; // 0..100
  mode: 'plane' | 'fall' | 'chute' | 'ground' | 'out';
  altitude: number; ads: boolean; scope: number; // zoom factor, 1 without a scope
  spread: number; // radians, half angle: size of the crosshair
  reloading: number; using: { id: HealId; done: number } | null; // 0..1
  bag: BagView; stunned: number; outside: boolean; // in the blue zone
  /** The shoulder camera looks along these after recoil. */ kickYaw: number; kickPitch: number;
}
export interface BattleResult { rank: number; total: number; kills: number; damage: number; headshots: number; seconds: number; by: { name: string; cause: DamageCause } | null }
export interface BattleView {
  phase: BattlePhase; seconds: number; alive: number; total: number; kills: number;
  zone: ZoneView; me: FighterStatus; near: readonly LootView[]; // within reach: the most useful near thing, then by distance
  loot: readonly LootView[]; // around the player only
  crates: readonly CrateView[]; planes: readonly PlaneView[]; thrown: readonly ThrownView[]; clouds: readonly CloudView[]; pings: readonly PingView[];
  /** Names by NpcView.id. After the end the camera follows this fighter. */ names: ReadonlyMap<number, string>; watching: number | null; /** Name of the last one left, once the match is over. */ winner: string | null;
  result: BattleResult | null;
}
/** Fighters are NpcView as well. `gun` is what they hold, for drawing. */
export interface FighterView extends NpcView { gun: GunId | 'bat' | ThrowId | null; helmet: 0 | 1 | 2 | 3; vest: 0 | 1 | 2 | 3; pack: 0 | 1 | 2 | 3; chute: boolean }

// ---------------------------------------------------------------- comms

export const COMMS_IDS = ['enemy', 'help', 'follow', 'wait', 'need_ammo', 'need_heal', 'thanks', 'loot', 'zone', 'yes', 'no', 'well_played'] as const;
export type CommsId = (typeof COMMS_IDS)[number];

// ---------------------------------------------------------------- events

/** Every noise in the battle. Sound, the ring on the screen and the ears of the bots all use this one event. */
export interface NoiseEvent {
  kind: 'shot' | 'step' | 'reload' | 'dry' | 'swing' | 'hit' | 'impact' | 'explosion' | 'smoke' | 'stun' | 'pin' | 'bounce' | 'plane' | 'crate' | 'chute' | 'land' | 'pickup' | 'heal' | 'comms';
  x: number; y: number; z: number;
  /** Fighter who made it, 0 for none. */ by: number; gun: GunId | null;
  /** Metres at which it can only just be heard in the open. */ reach: number;
  surface: 'asphalt' | 'brick' | 'dirt' | 'field' | 'water' | 'metal' | 'roof' | null; gait: 'crouch' | 'walk' | 'sprint' | null; muffled: boolean;
}
export interface BattleEvents {
  noise: NoiseEvent;
  /** One bullet, for the trace, the flash and the whiz past the ear. `hit` says what it struck. */
  tracer: { by: number; gun: GunId; from: Vec3; to: Vec3; speed: number; hit: 'none' | 'wall' | 'ground' | 'fighter' };
  /** The player hit somebody. */
  hitMarker: { damage: number; head: boolean; armour: boolean; out: boolean };
  /** The player was hit; yaw is the direction it came from. */
  hurt: { damage: number; yaw: number | null; cause: DamageCause };
  killFeed: { by: string | null; who: string; cause: DamageCause; head: boolean; mine: boolean; me: boolean; metres: number };
  burst: { kind: ThrowId; x: number; y: number; z: number };
  zoneNotice: { kind: 'soon' | 'shrinking' | 'closed'; phase: number; seconds: number };
  supply: { x: number; z: number };
  comms: { id: CommsId; by: number; name: string; text: Localized };
  battleOver: BattleResult;
  /** Something could not be done: bag full, no ammunition, courtyard closed. */
  battleHint: { id: 'bag_full' | 'no_ammo' | 'closed_ground' | 'full_health' | 'cannot_here' };
}

/** What the ring on the screen shows. Works without sound, for deaf players and muted phones. */
export interface SoundCue { kind: 'step' | 'shot' | 'vehicle' | 'explosion'; /** Direction in the world, yaw convention. */ yaw: number; metres: number; /** 0..1, falls while it fades. */ strength: number; above: -1 | 0 | 1 }

export const idleCommand = (): FighterCommand => ({ moveX: 0, moveY: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, jump: false, fire: false, ads: false, reload: false, nextMode: false, slot: null, throwId: null, use: null, take: null, drop: null });
