import type { CharacterId, Localized, MinigameKind, VehicleId, Weather } from '../core/contracts';

export interface LineDef { who: string; text: Localized }
export interface ActorDef { name: Localized; char: CharacterId }

/** Changes to the world when an objective starts or ends. */
export interface Effects { weather?: Weather | null; outage?: boolean; fireworks?: boolean; minutes?: number }

interface Base {
  text: Localized;
  /** Seconds on Normal. The clock stands still during dialogue. */
  time?: number;
  /** Said when the objective begins. */
  lines?: readonly LineDef[];
  onStart?: Effects; onDone?: Effects;
  /** Being stopped by the police fails the mission. */
  failOnBust?: boolean;
}

export type Stop = { kind: 'pickup' | 'drop'; place: string; count: number; char?: CharacterId };

export type Objective = Base & (
  | { type: 'goto'; place: string; radius?: number }
  | { type: 'enter_vehicle'; vehicle: VehicleId; place: string; loaded?: boolean }
  | { type: 'drive_to'; place: string; radius?: number }
  | { type: 'deliver'; places: readonly string[]; cargo: string; onFoot?: boolean }
  | { type: 'follow'; actor: string; path: readonly string[];
    /** Walk only the last part of the path, in metres. */
    length?: number; maxDistance: number }
  | { type: 'collect'; item: string; prop: string; place: string; count: number; spread: number }
  | { type: 'checkpoints'; route: readonly string[]; count: number; minKmh?: number; maxKmh?: number;
    /** End this many metres before the last place. */
    trim?: number }
  | { type: 'escort'; stops: readonly Stop[]; comfort?: boolean }
  | { type: 'wait'; seconds?: number; untilHour?: number }
  | { type: 'talk'; actor: string; place: string; dialogue: readonly LineDef[] }
  | { type: 'photo'; places: readonly string[]; maxDistance: number }
  | { type: 'lose_wanted'; stars: number }
  | { type: 'survive'; seconds: number }
  | { type: 'minigame'; kind: MinigameKind; place: string; target: number; seconds: number; strict?: boolean;
    /** Side games end after one round and pay for whatever was scored. */
    anyScore?: boolean }
);
export type ObjectiveType = Objective['type'];
export type ObjectiveOf<T extends ObjectiveType> = Extract<Objective, { type: T }>;

export interface MissionDef {
  id: string; chapter: number; title: Localized; giver: string;
  /** Where the mission marker stands. */
  place: string;
  reward: number;
  intro: readonly LineDef[]; outro: readonly LineDef[];
  objectives: readonly Objective[];
  /** Least cane left on the trolley, 0..1. */
  minLoad?: number;
  /** Uses a cargo meter that crashes wear down. */
  fragile?: boolean;
  /** The mission vehicle becomes the player's own. */
  keepVehicle?: boolean;
  achievement?: string;
}

export interface ChapterDef { chapter: number; title: Localized }
