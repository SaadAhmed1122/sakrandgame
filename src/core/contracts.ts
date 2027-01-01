/**
 * The single contract between layers. Change this file first, then providers and consumers.
 * World space (Three.js and glTF): x = east, y = up, z = -north, metres.
 * Data space (city.json): x = east, y = north. worldZ = -dataY.
 * yaw: radians, counterclockwise from above. Forward of any asset at yaw 0 is +Z,
 * so forward = (sin yaw, cos yaw) in (x, z). Right-hand side of a mover = (-cos yaw, sin yaw).
 */

import type { BagAction, BattleEvents, BattleInput, BattleView, CommsId, FighterView } from './battle';

export const TICK = 1 / 60;
export const MAX_STEPS = 4;

export type GameStateId = 'BOOT' | 'MENU' | 'LOADING' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
export const TRANSITIONS: Readonly<Record<GameStateId, readonly GameStateId[]>> = {
  BOOT: ['MENU'],
  MENU: ['LOADING'],
  LOADING: ['PLAYING', 'MENU'],
  PLAYING: ['PAUSED', 'GAME_OVER', 'VICTORY'],
  PAUSED: ['PLAYING', 'MENU', 'LOADING'],
  GAME_OVER: ['LOADING', 'MENU'],
  VICTORY: ['PLAYING', 'MENU'],
};

export type Weather = 'clear' | 'haze' | 'dust' | 'rain';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Quality = 'low' | 'medium' | 'high';
export type Language = 'en' | 'ur' | 'sd';
export type CameraMode = 'chase' | 'close' | 'hood';

export const VEHICLE_IDS = ['motorbike', 'rickshaw', 'van', 'sedan', 'truck', 'tractor_trolley', 'bus', 'police_pickup', 'ambulance', 'chingchi', 'loader', 'donkey_cart', 'hatchback'] as const;
export type VehicleId = (typeof VEHICLE_IDS)[number];
export const CHARACTER_IDS = ['player', 'man_a', 'man_b', 'man_cap', 'man_ajrak', 'elder', 'woman_a', 'woman_b', 'vendor', 'farmer', 'student_m', 'student_f', 'police', 'man_young', 'labourer', 'woman_abaya', 'woman_elder'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];
/** Decides the voice, the company people keep and the colours of their clothes. */
export const isWoman = (c: CharacterId): boolean => c.startsWith('woman') || c === 'student_f';
export const ANIMATIONS = ['idle', 'walk', 'run', 'sprint', 'jump', 'fall', 'crouch_idle', 'crouch_walk', 'talk', 'sit', 'drive', 'ride', 'knockdown', 'get_up', 'wave', 'listen', 'explain', 'sit_talk', 'carry', 'carry_walk', 'bowl', 'bat_wait', 'bat_hit',
  // Battle: both hands on a weapon, the parachute, throwing and treating a wound. Pistols use the same clips.
  'gun_idle', 'gun_walk', 'gun_run', 'gun_sprint', 'gun_aim', 'gun_aim_walk', 'gun_crouch', 'gun_crouch_walk', 'gun_reload', 'gun_jump', 'throw', 'swing', 'heal', 'skydive', 'chute', 'out'] as const;
export type AnimId = (typeof ANIMATIONS)[number];
/** Ground speed (m/s) at which each locomotion clip plays at rate 1. */
export const ANIM_SPEED: Partial<Record<AnimId, number>> = { walk: 1.4, carry_walk: 1.4, run: 3.6, sprint: 6.0, crouch_walk: 1.0, gun_walk: 1.4, gun_run: 3.6, gun_sprint: 6.0, gun_aim_walk: 1.4, gun_crouch_walk: 1.0 };

// ---------------------------------------------------------------- city.json

export type RoadClass = 'trunk' | 'trunk_link' | 'primary' | 'primary_link' | 'secondary' | 'tertiary' | 'unclassified' | 'residential' | 'living_street' | 'service' | 'track';
export interface RoadData { id: number; name: string; cls: RoadClass; width: number; surface: 'asphalt' | 'brick' | 'dirt'; oneway: boolean; bridge: boolean; /** One of two carriageways with a divider between them, on the right hand of whoever drives there. */ divided?: boolean; pts: [number, number, number][] }
/** [x, y, rotDeg, scale, variant] */
export type InstanceRow = [number, number, number, number, number];
export interface PlaceData { id: string; name: string; name_ur: string; name_sd: string; x: number; y: number; kind: string; rot: number; road: [number, number] }
/** A house with its real outline, as src/world/houses.ts reads it from the map. Metres east and north, corners counter-clockwise. */
export interface HouseData {
  pts: [number, number][];
  /** One digit for the wall that starts at each corner: 0 plain, 1 to the street, 2 to a yard, 3 hidden by the house beside it. */
  face: string;
  h: number; floors: number;
  /** Brick, plaster and so on, see STYLES in houseShapes.ts, and which shade of it. */
  style: number; tint: number;
}
/** All houses in one list of whole numbers. Written by pack() in scripts/data/outlines.py, which explains the order. */
export interface PackedHouses { count: number; data: readonly number[] }
/** Yard wall from x0, y0 to x1, y1 with the yard on its left: height, metres along it to the middle of an open gate (0: none), shade. */
export type YardWall = [number, number, number, number, number, number, number];

export interface CityJson {
  attribution: string;
  bounds: [number, number, number, number];
  roads: RoadData[];
  graph: { nodes: [number, number, number][]; edges: [number, number, number, RoadClass, number][] };
  canals: { name: string; width: number; pts: [number, number][] }[];
  rails: { pts: [number, number][] }[];
  fields: { crop: 'sugarcane' | 'cotton' | 'wheat' | 'banana' | 'forest'; poly: [number, number][] }[];
  wires: [number, number][][];
  /** Straight pieces of the low concrete divider of Main Road: both ends, and its paint: 0 bare, 1 black and yellow, 2 white. */
  dividers?: [number, number, number, number, number][];
  /** Rows of columns under the flyover: middle, direction of the deck in degrees, height of its underside. */
  piers?: [number, number, number, number][];
  instances: Record<string, InstanceRow[]>;
  /** Houses with their real outlines. Read them with housesOf() in src/world/houses.ts. */
  houses?: PackedHouses;
  yards?: YardWall[];
  places: PlaceData[];
  /** Real shops, offices, banks and schools at their real positions: scripts/data/shops.txt. Known to place() like all others. */
  shops: (PlaceData & { /** Cell of its board in the sign atlas. */ sign: number })[];
  districts: { id: string; name: string; x: number; y: number; r: number }[];
}

/** Provided by src/world/cityData.ts. World space unless noted. */
export interface CityService {
  readonly json: CityJson;
  /** Accepts a place id or `district:<id>` (nearest road node to its centre). Throws on unknown ids. */
  place(id: string): PlaceData;
  /** Where a person stands: 3 m in front of a landmark, or the point itself. */
  placePosition(id: string): Vec3;
  placeYaw(id: string): number;
  /** Nearest point on the road beside a place: where vehicles spawn and stop. yaw follows the road. */
  placeRoadside(id: string): Vec3 & { yaw: number };
  placeName(id: string, lang: Language): string;
  districtAt(x: number, z: number): string | null;
  /** Flyover deck only when yHint is within 3 m below it; canal banks included. */
  groundHeight(x: number, z: number, yHint?: number): number;
  isWater(x: number, z: number): boolean;
  /** Metres from the edge of the nearest road, negative on it. Infinity when no road is near. */
  roadEdge(x: number, z: number): number;
  surfaceAt(x: number, z: number): 'asphalt' | 'brick' | 'dirt' | 'field' | 'water';
}

export interface Vec3 { x: number; y: number; z: number }

/** Static collision, implemented by engine/collision.ts and filled by world/colliders.ts. */
export interface StaticBox { x: number; z: number; hw: number; hd: number; yaw: number; y0: number; y1: number; vehiclesOnly: boolean }
export interface CollisionService {
  addBox(b: StaticBox): void;
  finalize(): void;
  /** Push a circle out of static boxes. Returns the corrected position and the push normal, zero when free. */
  resolveCircle(x: number, z: number, y: number, radius: number, height: number, isVehicle: boolean, out: { x: number; z: number; nx: number; nz: number; depth: number }): boolean;
  /** First hit distance along a ray, or maxDist. Used by the camera and line of sight. */
  raycast(x: number, y: number, z: number, dx: number, dy: number, dz: number, maxDist: number): number;
  /** Highest box top under the point that is at most maxStep above y (walking on roofs, plinths). */
  supportHeight(x: number, z: number, y: number, maxStep: number): number;
}

// ---------------------------------------------------------------- input

/** One per simulation tick. Edge-triggered fields are true for exactly one tick. */
export interface InputFrame {
  moveX: number; // right positive
  moveY: number; // forward positive
  throttle: number; brake: number;
  steer: number; // -1 left, 1 right
  handbrake: boolean; horn: boolean; sprint: boolean;
  crouch: boolean; // toggled state
  jump: boolean; interact: boolean; enterExit: boolean; lights: boolean; radioNext: boolean; // edges
  camYaw: number; // direction the camera looks, same convention as yaw
  battle?: BattleInput; // only while a battle runs
}

// ---------------------------------------------------------------- simulation -> renderer

/** Current pose plus the previous tick's pose for interpolation. */
export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; px: number; py: number; pz: number; pyaw: number; ppitch: number; proll: number }

export interface VehicleView {
  readonly id: number; readonly type: VehicleId; readonly paint: number; readonly variant: number;
  pose: Pose; trailer: Pose | null; loaded: number; // cane load 0..1
  speed: number; // m/s along forward, negative in reverse
  steer: number; // wheel angle, radians, positive = left (counterclockwise)
  wheelSpin: number; // radians, accumulated
  swayPitch: number; swayRoll: number; // part of the pose tilt that is the body moving on its springs; the wheels do not follow it
  lights: boolean; braking: boolean; beacon: boolean; horn: boolean;
  health: number; // 0..1
  driver: CharacterId | null; passengers: number; parked: boolean;
}
/** What a person can hold: sack on the head, bag in the right hand, tea tray and bat in both. */
export type CarryId = 'sack' | 'bag' | 'tray' | 'bat';
export interface NpcView {
  readonly id: number; readonly char: CharacterId; readonly cloth: number;
  pose: Pose; anim: AnimId; animRate: number; visible: boolean; carrying: CarryId | null;
}
export interface PlayerView extends NpcView { vehicleId: number | null; stamina: number; health: number; onFoot: boolean }
export type MarkerKind = 'objective' | 'mission' | 'shop' | 'activity' | 'pickup' | 'waypoint' | 'property' | 'checkpoint';
export interface MarkerView { readonly id: string; kind: MarkerKind; x: number; y: number; z: number; radius: number; prop: string | null; label: string }

/** Small things that nobody holds: the ball and the crate of a cricket match in a lane. */
export interface LooseView { readonly kind: 'ball' | 'wicket'; pose: Pose; visible: boolean }

/** Live arrays, reused every tick: read, never keep or mutate. */
export interface SimView {
  player: PlayerView; vehicles: readonly VehicleView[]; npcs: readonly NpcView[]; loose: readonly LooseView[]; markers: readonly MarkerView[];
  hud: HudSnapshot; clock: ClockSnapshot;
  /** Only in a battle; then npcs are FighterView. */ battle?: BattleView; fighters?: readonly FighterView[];
}

export interface ClockSnapshot { day: number; minutes: number; night: number; /* 0 day .. 1 night */ weather: Weather; weatherBlend: number; outage: boolean }
export interface MissionSnapshot {
  id: string; title: Localized; objective: Localized; step: number; steps: number;
  timeLeft: number | null; progress: { value: number; max: number } | null; meter: { label: string; value: number } | null;
}
export interface HudSnapshot {
  money: number; stars: number; evading: boolean; district: string | null; health: number; stamina: number;
  prompt: { action: 'interact' | 'enterExit'; text: Localized } | null;
  vehicle: { type: VehicleId; kmh: number; rpm: number; fuel: number; health: number; radio: number } | null;
  mission: MissionSnapshot | null; route: readonly Vec3[]; target: Vec3 | null;
  activity: { id: string; title: Localized; timeLeft: number | null; score: number | null } | null;
  busted: number; // 0..1 progress of being stopped by police
}
export interface Localized { en: string; ur?: string; sd?: string }

// ---------------------------------------------------------------- events

/** Simulation (and state machine) -> presentation. Payloads are plain data. */
export interface GameEvents extends BattleEvents {
  stateChanged: { from: GameStateId; to: GameStateId };
  worldReset: Record<string, never>;
  loading: { ratio: number; label: string };
  toast: { text: Localized; kind: 'info' | 'good' | 'bad' | 'money' };
  /** `voice` and `next` name recordings, `actor` is an NPC id, `phone` is a voice on the line. */
  dialogue: { speaker: Localized; text: Localized; seconds: number; voice: string; actor: number | null; you: boolean; phone: boolean; next: string | null } | null;
  /** Someone in the street calls out. No subtitle is needed to understand it. */
  speech: { voice: string; x: number; z: number };
  /** Something in the street makes a short sound: a bat meets a ball. */
  streetSound: { id: 'bat'; x: number; z: number };
  /** People near the player talk to each other in Sindhi. Null when they stop. */
  overheard: { actor: number; voice: string; next: string | null; text: Localized; x: number; z: number; seconds: number } | null;
  /** The phone rings with work; null when it stops. */
  call: { id: string; name: Localized; text: Localized; seconds: number } | null;
  /** The route guide speaks. */
  guide: { id: 'ahead_left' | 'ahead_right' | 'left' | 'right' | 'back' | 'arrived' };
  nowPlaying: { title: string; artist: string } | null;
  moneyChanged: { balance: number; delta: number };
  starsChanged: { stars: number; reason: string };
  busted: { fine: number };
  bribeOffer: { amount: number };
  missionStarted: { id: string; title: Localized; chapter: number };
  missionCompleted: { id: string; title: Localized; reward: number };
  missionFailed: { id: string; reason: Localized };
  chapterStarted: { chapter: number; title: Localized };
  activityFinished: { id: string; score: number; reward: number };
  collectible: { kind: string; count: number; total: number };
  achievement: { id: string; title: Localized };
  districtEntered: { id: string; name: string };
  minigame: { kind: MinigameKind; target: number; seconds: number };
  shop: { id: string; title: Localized; items: ShopItem[] };
  collision: { x: number; y: number; z: number; impulse: number; player: boolean };
  knockdown: { x: number; y: number; z: number };
  footstep: { x: number; y: number; z: number; surface: string; run: boolean };
  horn: { x: number; z: number; type: VehicleId; id: number };
  playerVehicle: { type: VehicleId | null };
  photo: { place: string | null };
  fireworks: { x: number; y: number; z: number };
  saved: { slot: number; ok: boolean };
  settingsChanged: { key: keyof Settings };
}
export type MinigameKind = 'queue' | 'sign_paint' | 'breakers' | 'traffic' | 'truck_art' | 'cricket' | 'fishing';
export interface ShopItem { id: string; name: Localized; price: number; owned: boolean; affordable: boolean }

/** Presentation -> simulation or shell. */
export interface Intents {
  newGame: { difficulty: Difficulty };
  startBattle: { difficulty: Difficulty }; battleAgain: Record<string, never>; watchNext: Record<string, never>;
  /** A quick message, spoken aloud and marked on the map where the player looks. */ sendComms: { id: CommsId }; bagAction: BagAction;
  continueGame: { slot: number };
  saveGame: { slot: number };
  pause: Record<string, never>; resume: Record<string, never>; quitToMenu: Record<string, never>;
  restartCheckpoint: Record<string, never>;
  startMission: { id: string }; abortMission: Record<string, never>;
  setWaypoint: { x: number; z: number } | null;
  buy: { shop: string; item: string }; closeShop: Record<string, never>;
  bribe: { accept: boolean };
  minigameResult: { kind: MinigameKind; success: boolean; score: number };
  skipDialogue: Record<string, never>;
  answerCall: { accept: boolean };
  nextTrack: Record<string, never>;
  takePhoto: Record<string, never>;
  cameraMode: Record<string, never>;
}

export interface Bus<M> {
  on<K extends keyof M>(type: K, fn: (payload: M[K]) => void): () => void;
  emit<K extends keyof M>(type: K, payload: M[K]): void;
  clear(): void;
}

// ---------------------------------------------------------------- settings and saves

export interface Settings {
  language: Language; quality: Quality | 'auto'; difficulty: Difficulty;
  master: number; music: number; sfx: number; ambient: number; radio: number; voice: number; // 0..1
  voiceLang: 'ur' | 'sd' | 'en' | 'off'; guide: boolean;
  sensitivity: number; invertY: boolean; shake: number; fov: number; textScale: number;
  subtitles: boolean; reducedMotion: boolean; leftHanded: boolean; steerMode: 'buttons' | 'wheel' | 'tilt'; units: 'kmh' | 'mph';
}
export interface SettingsService { readonly value: Readonly<Settings>; set<K extends keyof Settings>(key: K, v: Settings[K]): void; reset(): void }
export interface SaveMeta { slot: number; day: number; chapter: number; money: number; savedAt: number }
export interface SaveService {
  write(slot: number, data: SaveData): boolean; read(slot: number): SaveData | null; meta(slot: number): SaveMeta | null; remove(slot: number): void;
}
export interface SaveData { version: 1; savedAt: number; difficulty: Difficulty; clock: { day: number; minutes: number; weather: Weather }; player: { x: number; y: number; z: number; yaw: number; health: number }; sections: Record<string, unknown> }

// ---------------------------------------------------------------- simulation facade

export interface SimDeps { city: CityService; collision: CollisionService; roads: RoadGraphService; events: Bus<GameEvents>; intents: Bus<Intents>; difficulty: Difficulty; voiceLang?: () => Settings['voiceLang']; seed: number; density: number /* 0.4 phone .. 1 desktop */ }
export interface MissionListItem { id: string; chapter: number; title: Localized; status: 'locked' | 'available' | 'active' | 'done'; place: string; reward: number }
export interface SimulationApi {
  readonly view: SimView;
  step(input: InputFrame): void; // exactly one TICK
  /** Pure queries for UI. */
  missions(): readonly MissionListItem[];
  stats(): Readonly<Record<string, number>>;
  save(): SaveData;
  load(d: SaveData): void;
  dispose(): void;
}

export interface RoadGraphService {
  nearestNode(x: number, z: number, y?: number): number;
  nodePosition(id: number): Vec3;
  edgesFrom(node: number): readonly RoadEdge[];
  nearestOnRoad(x: number, z: number, y?: number): { x: number; y: number; z: number; yaw: number; dist: number; edge: RoadEdge | null };
  /** GPS polyline on road centrelines, first and last points are the given ones. Empty when unreachable. */
  findPath(from: Vec3, to: Vec3): Vec3[];
  findNodePath(a: number, b: number): number[];
  /** Position on the left-hand lane travelling along the edge. */
  lanePoint(edge: RoadEdge, t: number, lane: number, out: Vec3): Vec3;
  randomNodeNear(x: number, z: number, rMin: number, rMax: number, rng: () => number): number;
}
/** Directed: a to b. One-way roads have no reverse edge. */
export interface RoadEdge { id: number; a: number; b: number; length: number; cls: RoadClass; width: number; road: number; lanes: number; speed: number /* m/s limit */ }

// ---------------------------------------------------------------- helpers

export const toWorldZ = (dataY: number): number => -dataY;
export const degToYaw = (rotDeg: number): number => (rotDeg * Math.PI) / 180;
export const yawTo = (dx: number, dz: number): number => Math.atan2(dx, dz);
export function wrapAngle(a: number): number {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
}
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const makePose = (x = 0, y = 0, z = 0, yaw = 0): Pose => ({ x, y, z, yaw, pitch: 0, roll: 0, px: x, py: y, pz: z, pyaw: yaw, ppitch: 0, proll: 0 });
