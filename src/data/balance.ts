import type { Difficulty, RoadClass, VehicleId } from '../core/contracts';

/** Every tunable gameplay number. Units: metres, seconds, m/s, rupees, ratios 0..1. */

export const KMH = 3.6;

export interface VehicleSpec {
  length: number; width: number; height: number; mass: number;
  topSpeed: number; accel: number; brake: number;
  /** Comfortable cruising speed in AI traffic. */
  cruise: number;
  seats: number; price: number; repairFull: number;
  /** Rider or driver is visible and can fall off. */
  open: boolean;
  /** Distance along forward from the vehicle centre to the driver door. */
  door: number;
  trailer: number;
  /** Pulled by an animal: no fuel, no engine and nothing that breaks. */
  animal?: true;
  /** Always carries goods. */
  cargo?: true;
}

export const VEHICLES: Readonly<Record<VehicleId, VehicleSpec>> = {
  motorbike: { length: 2.0, width: 0.75, height: 1.1, mass: 190, topSpeed: 95 / KMH, accel: 3.2, brake: 6, cruise: 11, seats: 1, price: 45_000, repairFull: 400, open: true, door: 0, trailer: 0 },
  rickshaw: { length: 2.7, width: 1.3, height: 1.8, mass: 520, topSpeed: 50 / KMH, accel: 2.0, brake: 5, cruise: 8.5, seats: 3, price: 90_000, repairFull: 900, open: true, door: 0.5, trailer: 0 },
  van: { length: 3.3, width: 1.45, height: 1.9, mass: 950, topSpeed: 100 / KMH, accel: 2.4, brake: 6, cruise: 11, seats: 6, price: 220_000, repairFull: 1_500, open: false, door: 0.7, trailer: 0 },
  sedan: { length: 4.6, width: 1.75, height: 1.45, mass: 1250, topSpeed: 150 / KMH, accel: 3.0, brake: 7, cruise: 13, seats: 3, price: 480_000, repairFull: 2_000, open: false, door: 0.3, trailer: 0 },
  hatchback: { length: 3.3, width: 1.4, height: 1.41, mass: 650, topSpeed: 125 / KMH, accel: 2.7, brake: 6.5, cruise: 12, seats: 3, price: 320_000, repairFull: 1_400, open: false, door: 0.25, trailer: 0 },
  truck: { length: 8.5, width: 2.5, height: 3.8, mass: 9000, topSpeed: 85 / KMH, accel: 1.2, brake: 4, cruise: 14, seats: 2, price: 900_000, repairFull: 4_000, open: false, door: 2.9, trailer: 0 },
  tractor_trolley: { length: 3.6, width: 1.9, height: 2.4, mass: 2600, topSpeed: 38 / KMH, accel: 1.1, brake: 4, cruise: 7, seats: 6, price: 600_000, repairFull: 2_500, open: true, door: -0.4, trailer: 5.5 },
  bus: { length: 11, width: 2.5, height: 3.3, mass: 11000, topSpeed: 95 / KMH, accel: 1.2, brake: 4, cruise: 14, seats: 30, price: 1_200_000, repairFull: 4_000, open: false, door: 4.3, trailer: 0 },
  police_pickup: { length: 5.2, width: 1.85, height: 1.9, mass: 1850, topSpeed: 145 / KMH, accel: 3.4, brake: 7, cruise: 11, seats: 4, price: 0, repairFull: 3_000, open: false, door: 0.4, trailer: 0 },
  ambulance: { length: 4.8, width: 1.9, height: 2.3, mass: 2300, topSpeed: 130 / KMH, accel: 2.8, brake: 6, cruise: 13, seats: 3, price: 0, repairFull: 3_000, open: false, door: 0.9, trailer: 0 },
  chingchi: { length: 2.95, width: 1.3, height: 2.02, mass: 460, topSpeed: 45 / KMH, accel: 1.8, brake: 5, cruise: 8.5, seats: 6, price: 110_000, repairFull: 900, open: true, door: 0.4, trailer: 0 },
  loader: { length: 3.3, width: 1.42, height: 1.87, mass: 1250, topSpeed: 90 / KMH, accel: 2.2, brake: 6, cruise: 10.5, seats: 2, price: 240_000, repairFull: 1_500, open: false, door: 0.88, trailer: 0, cargo: true },
  donkey_cart: { length: 3.7, width: 1.25, height: 1.47, mass: 420, topSpeed: 20 / KMH, accel: 1.2, brake: 3, cruise: 4.2, seats: 2, price: 0, repairFull: 0, open: true, door: -0.1, trailer: 0, animal: true, cargo: true },
};

/** How people sit on it. */
export const postureOf = (type: VehicleId): 'ride' | 'drive' | 'sit' => (type === 'motorbike' || type === 'chingchi' ? 'ride' : type === 'donkey_cart' ? 'sit' : 'drive');

/** Matches engine/tunings.ts: hitch behind the tractor centre, and trolley centre behind the hitch. */
export const HITCH_BACK = 1.85;
export const TROLLEY = { length: 5.5, width: 2.3, drawbar: 2.75 } as const;

export const PLAYER = {
  walk: 1.4, jog: 3.6, sprint: 6, crouch: 1, accel: 18, turnRate: 11,
  radius: 0.3, height: 1.7, stepUp: 0.35, jump: 4.4, gravity: 12,
  sprintSeconds: 12, sprintRefill: 8, regenDelay: 6, regenPerSecond: 0.025,
  foodSeconds: 40 * 60, downSeconds: 2, getUpSeconds: 1.2, wadeFactor: 0.45,
  hospitalFee: 500, startMoney: 1_000, knockSpeed: 2.4, damagePerMps: 0.045,
  enterRange: 3.2, enterSeconds: 0.55, enterWalkTimeout: 4, enterStuck: 0.6, exitSpeed: 2,
  fallDamageSpeed: 9.5,
} as const;

export const FUEL = { tankSeconds: 25 * 60, fullPrice: 1_500, limpSpeed: 5 } as const;
/** Speed change in a crash (m/s) below which nothing breaks, and health lost per m/s above it. */
export const DAMAGE = { threshold: 2.2, perMps: 0.034, fallOff: 6.5, crashStat: 4 } as const;

export const DIFFICULTY: Readonly<Record<Difficulty, { time: number; damage: number; heat: number }>> = {
  easy: { time: 1.35, damage: 0.6, heat: 0.7 },
  normal: { time: 1, damage: 1, heat: 1 },
  hard: { time: 0.85, damage: 1.3, heat: 1.25 },
};

export const HEAT = {
  crash: 6, knockdown: 18, theft: 20, policeHit: 25, bazaarSpeed: 4,
  thresholds: [15, 35, 55, 75, 92], loseSight: 120, evadeDelay: 6, arriveSeconds: 30, drain: 4,
  bustRange: 6, bustSpeed: 5 / KMH, bustSeconds: 3, finePerStar: 300, bribePerStar: 150,
  bribeChance: 0.6, bribeSeconds: 12, bazaarKmh: 40, bazaarRadius: 70, policeNear: 60,
} as const;
export const POLICE_UNITS: readonly number[] = [0, 1, 2, 3, 4, 5];
export const ROADBLOCKS: readonly number[] = [0, 0, 0, 0, 1, 2];

export const CLOCK = {
  minutesPerSecond: 1440 / (48 * 60), startMinutes: 8 * 60, open: 8 * 60, close: 21 * 60,
  nightBazaarOpen: 18 * 60, nightBazaarClose: 23 * 60, blendSeconds: 20, skipFactor: 90,
} as const;

/** Relative share of people outside for each hour of the day. */
export const PED_HOURS: readonly number[] = [
  0.12, 0.08, 0.06, 0.06, 0.12, 0.3, 0.45, 0.6, 0.8, 0.95, 1, 0.9,
  0.75, 0.65, 0.6, 0.65, 0.8, 0.9, 0.97, 1, 0.9, 0.7, 0.45, 0.25,
];
export const TRAFFIC_HOURS: readonly number[] = [
  0.3, 0.25, 0.25, 0.25, 0.35, 0.5, 0.7, 0.9, 1, 1, 1, 0.95,
  0.9, 0.9, 0.9, 0.95, 1, 1, 1, 0.95, 0.85, 0.7, 0.5, 0.4,
];

/** `bazaarCrowd`: how many times more people the roofed bazaar lanes hold. */
export const CAPS = { vehicles: 32, people: 60, parkedShare: 0.3, peopleCurve: 0.62, bazaarCrowd: 1.6 } as const;

/** Motorbikes often ride together: how often, how many follow the first one at most, and the metres between them. */
export const BIKE_GROUP = { chance: 0.45, followers: 3, gap: [4.5, 8] } as const;

export type TrafficMix = readonly (readonly [VehicleId, number])[];
const TOWN: TrafficMix = [['motorbike', 38], ['rickshaw', 19], ['chingchi', 11], ['van', 12], ['hatchback', 12], ['sedan', 6], ['loader', 8], ['donkey_cart', 4]];
const HIGHWAY: TrafficMix = [['truck', 24], ['bus', 12], ['sedan', 13], ['hatchback', 13], ['van', 13], ['tractor_trolley', 12], ['motorbike', 14], ['loader', 8], ['police_pickup', 2], ['ambulance', 1]];
const MAIN: TrafficMix = [['motorbike', 31], ['rickshaw', 15], ['chingchi', 9], ['van', 12], ['hatchback', 13], ['sedan', 7], ['loader', 8], ['truck', 5], ['bus', 5], ['tractor_trolley', 4], ['police_pickup', 2], ['ambulance', 1]];
export const TRAFFIC_MIX: Readonly<Record<RoadClass, TrafficMix>> = {
  trunk: HIGHWAY, trunk_link: HIGHWAY, primary: MAIN, primary_link: MAIN, secondary: MAIN, tertiary: MAIN,
  unclassified: [['motorbike', 45], ['tractor_trolley', 12], ['rickshaw', 11], ['chingchi', 12], ['loader', 8], ['donkey_cart', 9], ['van', 8]],
  residential: TOWN, living_street: [['motorbike', 56], ['rickshaw', 20], ['chingchi', 12], ['donkey_cart', 6]], service: TOWN,
  track: [['motorbike', 60], ['tractor_trolley', 18], ['donkey_cart', 18]],
};
export const CLASS_SPEED: Readonly<Record<RoadClass, number>> = {
  trunk: 20, trunk_link: 12, primary: 14, primary_link: 10, secondary: 12.5, tertiary: 12,
  unclassified: 9, residential: 6.5, living_street: 4.5, service: 5, track: 5,
};

export const TRAFFIC = {
  spawnMin: 95, spawnMax: 240, despawn: 300, near: 55, headway: 1.3, minGap: 2.2,
  honkAfter: 2.5, bypassAfter: 3, ignoreJunctionAfter: 9, recycleAfter: 22, giveUpAfter: 20, ghostAfter: 18,
  junctionHold: 7, reactionRange: 45,
} as const;
export const PEOPLE = {
  spawnMin: 28, spawnMax: 80, despawn: 100, openMin: 62, reachCurve: 0.285, /** A crowd has one kind of person per so many people: every kind costs a phone two draw calls. */ perKind: 3.4, near: 32, walkMin: 1.15, walkMax: 1.6, runSpeed: 3.6,
  dodgeSeconds: 1.3, panicRadius: 18, radius: 0.27,
} as const;

export const ECONOMY = {
  fareBase: 60, farePerKm: 45, fareTip: 50, courierBase: 120, courierPerKm: 40,
  race: [1_500, 700, 300], caneLoad: 900, cricketRun: 25, fishMin: 80, fishMax: 600, stunt: 500, photoSpot: 200, ajrak: 150,
  shopIncome: 2_000, careBonus: 0.1,
} as const;

/** `paint` and `cloth` are palette indexes; render/ owns the colours. */
export const PALETTE = { paints: 5, cloths: 24 } as const;
