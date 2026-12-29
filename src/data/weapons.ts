import type { AmmoId, AttachId, FireMode, GunId, HealId, ThrowId } from '../core/battle';

/**
 * Numbers of the fight. Invented and balanced against each other; no real weapon is meant.
 * Metres, seconds, health points (100 is full), radians where the name says nothing else.
 */
const DEG = Math.PI / 180;
export interface GunSpec {
  readonly ammo: AmmoId; readonly damage: number; /** Factor for a hit on the head. */ readonly head: number;
  /** Full damage up to `from`, then falling to the share `least` at `to`. */ readonly falloff: { readonly from: number; readonly to: number; readonly least: number };
  readonly perSecond: number; readonly modes: readonly FireMode[]; /** Shots of one burst. */ readonly burst: number;
  readonly mag: number; readonly bigMag: number; readonly reload: number;
  /** Muzzle speed, m/s. */ readonly speed: number; /** Pull of the ground, m/s2. */ readonly drop: number; /** The sight is right up to here. */ readonly zero: number;
  readonly pellets: number;
  /** Half angles of the cone: from the hip, through the sight, and what each shot adds until it settles. */ readonly hip: number; readonly ads: number; readonly bloom: number;
  /** Seconds to raise the sight. */ readonly raise: number;
  /** Kicks of the shots of one long burst in degrees, [to the left, up]. The last three repeat. */ readonly kicks: readonly (readonly [number, number])[];
  /** How far a shot is heard. */ readonly reach: number;
  /** Bore from the grip, [up, forward], as the models are built. */ readonly muzzle: readonly [number, number];
  readonly fits: readonly AttachId[];
}

export const WEAPONS: Readonly<Record<GunId, GunSpec>> = {
  pistol: {
    ammo: 'ammo_light', damage: 28, head: 2, falloff: { from: 18, to: 80, least: 0.45 }, perSecond: 5, modes: ['single'], burst: 1, mag: 15, bigMag: 22, reload: 1.7,
    speed: 360, drop: 9.8, zero: 50, pellets: 1, hip: 1.5 * DEG, ads: 0.28 * DEG, bloom: 0.35 * DEG, raise: 0.16,
    kicks: [[0, 0.8], [0.15, 0.8], [-0.15, 0.8]], reach: 350, muzzle: [0.052, 0.385], fits: ['muzzle', 'magazine'],
  },
  smg: {
    ammo: 'ammo_light', damage: 25, head: 1.8, falloff: { from: 22, to: 110, least: 0.45 }, perSecond: 12.5, modes: ['auto', 'burst', 'single'], burst: 3, mag: 30, bigMag: 42, reload: 2.1,
    speed: 400, drop: 9.8, zero: 60, pellets: 1, hip: 1.7 * DEG, ads: 0.24 * DEG, bloom: 0.1 * DEG, raise: 0.18,
    kicks: [[0, 0.3], [0.05, 0.34], [-0.08, 0.36], [-0.14, 0.34], [0.1, 0.3], [0.18, 0.28], [-0.12, 0.28], [-0.1, 0.26], [0.2, 0.26]], reach: 400, muzzle: [0.055, 0.425], fits: ['scope2', 'muzzle', 'magazine'],
  },
  rifle: {
    ammo: 'ammo_heavy', damage: 36, head: 2.2, falloff: { from: 60, to: 320, least: 0.6 }, perSecond: 9.5, modes: ['auto', 'single'], burst: 1, mag: 30, bigMag: 40, reload: 2.6,
    speed: 690, drop: 9.8, zero: 100, pellets: 1, hip: 2.3 * DEG, ads: 0.1 * DEG, bloom: 0.13 * DEG, raise: 0.24,
    kicks: [[0, 0.5], [0.06, 0.56], [0.1, 0.6], [-0.16, 0.56], [-0.24, 0.5], [0.16, 0.46], [0.3, 0.44], [-0.24, 0.42], [-0.12, 0.42], [0.3, 0.42]], reach: 600, muzzle: [0.055, 0.62], fits: ['scope2', 'scope4', 'muzzle', 'magazine'],
  },
  carbine: {
    ammo: 'ammo_heavy', damage: 31, head: 2.2, falloff: { from: 55, to: 300, least: 0.6 }, perSecond: 10.8, modes: ['auto', 'burst', 'single'], burst: 3, mag: 30, bigMag: 40, reload: 2.3,
    speed: 740, drop: 9.8, zero: 100, pellets: 1, hip: 2 * DEG, ads: 0.09 * DEG, bloom: 0.1 * DEG, raise: 0.21,
    kicks: [[0, 0.38], [0.04, 0.42], [-0.06, 0.44], [-0.12, 0.42], [0.08, 0.38], [0.16, 0.36], [-0.14, 0.34], [-0.08, 0.34], [0.18, 0.34]], reach: 560, muzzle: [0.055, 0.52], fits: ['scope2', 'scope4', 'muzzle', 'magazine'],
  },
  shotgun: {
    ammo: 'ammo_shell', damage: 14, head: 1.4, falloff: { from: 8, to: 38, least: 0.2 }, perSecond: 1.25, modes: ['single'], burst: 1, mag: 5, bigMag: 8, reload: 3,
    speed: 320, drop: 9.8, zero: 25, pellets: 8, hip: 3 * DEG, ads: 2.1 * DEG, bloom: 0.4 * DEG, raise: 0.2,
    kicks: [[0.2, 2.4], [-0.2, 2.4], [0.1, 2.4]], reach: 520, muzzle: [0.062, 0.6], fits: ['magazine'],
  },
  sniper: {
    ammo: 'ammo_long', damage: 86, head: 2.6, falloff: { from: 200, to: 600, least: 0.75 }, perSecond: 0.75, modes: ['single'], burst: 1, mag: 5, bigMag: 8, reload: 3.3,
    speed: 800, drop: 9.8, zero: 150, pellets: 1, hip: 4.5 * DEG, ads: 0.03 * DEG, bloom: 1 * DEG, raise: 0.36,
    kicks: [[0.2, 3], [-0.2, 3], [0.1, 3]], reach: 700, muzzle: [0.066, 0.8], fits: ['scope2', 'scope4', 'muzzle', 'magazine'],
  },
};

export const SHOOTING = {
  /** Grip of the weapon in the right hand: height above the feet, metres to the right of and in front of the body. */
  stand: 1.42, crouch: 1, handRight: 0.1, handForward: 0.28,
  /** Farthest a bullet flies. */ range: 700,
  /** The cone grows with speed (share per m/s), in the air and while dizzy, and shrinks when crouched and still. */ moving: 0.32, air: 3, dizzy: 3, crouched: 0.72, bloomMost: 6, settle: 5.5,
  /** Random part of a kick, and what the muzzle attachment, crouching and the sight leave of it. */ kickRandom: 0.22, kickMuzzle: 0.8, kickCrouch: 0.85, kickHip: 1.15,
  /** The view returns: slowly while firing, then quickly. Per second. */ returnFiring: 1.6, returnRest: 7, restAfter: 0.16,
  muffledReach: 120, reloadReach: 14, dryReach: 10, impactReach: 32, hitReach: 26,
  /** Seconds to take another weapon in hand; a click shortly before the gun is ready still counts. */ draw: 0.35, early: 0.14,
  /** The weapon stays at the shoulder so long after a shot. */ upAfterShot: 0.9,
} as const;

/** Bodies as bullets see them. Radii and heights above the feet. */
export const HITBOX = { radius: 0.27, top: 1.42, headUp: 1.6, headRadius: 0.155, crouchTop: 0.92, crouchHeadUp: 1.1 } as const;

export const ARMOUR = {
  /** Share of the damage it takes, by level, and how much it takes before it breaks. */
  share: [0, 0.3, 0.4, 0.55], helmet: [0, 60, 110, 180], vest: [0, 90, 150, 230],
} as const;

export interface HealSpec { readonly seconds: number; readonly health: number; /** Heals no further than this. */ readonly upTo: number; readonly boost: number }
export const HEALS: Readonly<Record<HealId, HealSpec>> = {
  bandage: { seconds: 3, health: 15, upTo: 75, boost: 0 }, first_aid: { seconds: 5, health: 75, upTo: 75, boost: 0 }, med_kit: { seconds: 7, health: 100, upTo: 100, boost: 0 },
  drink: { seconds: 3, health: 0, upTo: 0, boost: 40 }, chai: { seconds: 4.5, health: 0, upTo: 0, boost: 60 },
};
export const BOOST = { drain: 0.5, /** Health per second at full boost. */ heal: 1, /** Runs faster above this. */ fastFrom: 50, faster: 0.06, healReach: 9 } as const;

export interface ThrowSpec { readonly fuse: number; readonly radius: number; readonly reach: number }
export const THROWS: Readonly<Record<ThrowId, ThrowSpec>> = { frag: { fuse: 3.2, radius: 9, reach: 850 }, smoke: { fuse: 1.6, radius: 5.5, reach: 45 }, stun: { fuse: 2, radius: 11, reach: 320 } };
export const THROWING = {
  speed: 17, /** With the sight button: a short throw from below. */ soft: 8.5, lift: 0.16, /** From letting go to leaving the hand, and until the next. */ release: 0.36, again: 1.1, longest: 8,
  gravity: 9.8, bounce: 0.42, grip: 0.62, size: 0.08, pinReach: 12, bounceReach: 25,
  fragDamage: 125, fragFull: 2.5, /** Up to so many seconds dizzy, less with distance and with the back turned. */ stunSeconds: 5, stunBehind: 0.45,
  smokeGrow: 3, smokeSeconds: 24, smokeFade: 6, /** Metres of thick smoke that hide a person. */ smokeHides: 1.7,
} as const;

export const BAT = { damage: 45, reach: 1.9, /** Half angle of the swing. */ cone: 55 * DEG, seconds: 0.6, hitAt: 0.22, again: 0.8, swingReach: 12, hitReach: 22 } as const;

export const BAG = { room: [100, 150, 200, 250], /** Rounds worth carrying, by kind. */ enough: { ammo_light: 150, ammo_heavy: 150, ammo_shell: 30, ammo_long: 30 }, heals: { bandage: 10, first_aid: 3, med_kit: 2, drink: 3, chai: 3 }, throws: 2 } as const;

/** Moving, falling, climbing. */
export const BODY = {
  walk: 1.4, run: 3.6, sprint: 6, crouch: 1.5, aim: 1.4, firing: 2.2, healing: 1.4, wade: 0.45, dizzy: 0.6, accel: 22, airAccel: 5, turn: 14,
  radius: 0.3, height: 1.7, stepUp: 0.35, jump: 4.4, gravity: 12, edge: 5,
  /** Highest edge for a person: yard walls are up to 1.9 m, and a parachute can end in a yard without a gate. Computer players keep to LOOT.climb, which their way finding knows. */ climb: 1.9, climbSeconds: 0.35, climbPerMetre: 0.32,
  /** Landing faster than this hurts: a fall of about 5 m. */ safeLanding: 11, hurtPerMps: 9,
  reach: { crouch: 8, walk: 20, run: 28, sprint: 35 }, stride: { crouch: 0.7, walk: 0.75, run: 1.35, sprint: 1.7 }, landReach: 26,
  outSeconds: 2.5,
} as const;

export const FLIGHT = {
  fall: 50, fallAccel: 14, fallSteer: 20, chute: 6, chuteSteer: 9, chuteAccel: 34, steerAccel: 12,
  /** Opens by itself this high above whatever is below. */ opensAt: 85, chuteReach: 120,
  /** Below this the parachute leaves water and closed courtyards by itself, and does not sink the last metres before it is clear. */ careful: 55, hover: 5, search: 60, keepOff: 1.5,
  /** The last ones jump this long before the end of the line. */ lastJump: 330, /** Room to the edge of the map. */ edge: 60,
} as const;
