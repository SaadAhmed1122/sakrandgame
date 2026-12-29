import type { CommsId, GunId } from '../core/battle';
import type { Difficulty } from '../core/contracts';

/** How well a computer player sees, reacts and shoots. Metres, seconds, radians. */
export interface BotSkill {
  /** Farthest a standing person is seen in the open, and seconds until somebody at that distance is noticed. */ readonly sight: number; readonly notice: number;
  /** From noticing to the first shot: shortest and longest. */ readonly reaction: readonly [number, number];
  /** Error of the aim once it has settled, as an angle and in metres at the target; how many times larger at first; seconds until it has settled. */
  readonly aim: number; readonly wobble: number; readonly first: number; readonly settle: number;
  /** Share of the target's speed that is judged wrongly, and share of the recoil that is held down. */ readonly lead: number; readonly kick: number;
  /** Fastest turn, radians per second. */ readonly turn: number;
  /** Rest between two bursts, and factor on the length of a burst. */ readonly rest: readonly [number, number]; readonly burst: number;
  /** Chance to use a grenade when it would help. */ readonly toss: number;
  /** Against the person who plays: the error of the aim and the time to react times this, the chance to start a fight divided by it. */ readonly mercy: number;
}
export const BOT_SKILL: Readonly<Record<Difficulty, BotSkill>> = {
  easy: { sight: 70, notice: 1.5, reaction: [0.55, 1.1], aim: 0.04, wobble: 0.62, first: 4.2, settle: 2.4, lead: 0.5, kick: 0.35, turn: 4.5, rest: [0.5, 1.1], burst: 0.8, toss: 0.25, mercy: 2.1 },
  normal: { sight: 85, notice: 1.1, reaction: [0.35, 0.75], aim: 0.028, wobble: 0.5, first: 4, settle: 2, lead: 0.32, kick: 0.55, turn: 6.5, rest: [0.3, 0.75], burst: 1, toss: 0.45, mercy: 1.2 },
  hard: { sight: 100, notice: 0.8, reaction: [0.24, 0.5], aim: 0.019, wobble: 0.4, first: 3.6, settle: 1.6, lead: 0.2, kick: 0.72, turn: 9, rest: [0.2, 0.5], burst: 1.15, toss: 0.6, mercy: 1 },
};

export type NatureId = 'calm' | 'bold' | 'hider' | 'sniper';
/** Character. Shares and chances 0..1. */
export interface BotNature {
  /** So many of ten fighters. */ readonly weight: number;
  /** Health below which it breaks off a fight. */ readonly weak: number;
  /** Chance to look for a fight that it only hears, and to push somebody who hides. */ readonly hunt: number; readonly push: number;
  /** Goes for people up to this share of the reach of the weapon. */ readonly range: number;
  /** Seconds in one hiding place. */ readonly stay: readonly [number, number];
  /** Likes busy landing places. */ readonly crowd: number; /** Seconds of spare time with which it leaves for the circle. */ readonly early: number;
  /** Chance to open fire on somebody who has done nothing yet, close by and at the limit of its reach. */ readonly start: readonly [number, number];
  /** Chance to fight from behind a wall. */ readonly cover: number;
}
export const BOT_NATURE: Readonly<Record<NatureId, BotNature>> = {
  calm: { weight: 4, weak: 60, hunt: 0.25, push: 0.4, range: 0.95, stay: [25, 60], crowd: 0.35, early: 28, start: [0.5, 0.03], cover: 0.65 },
  bold: { weight: 3, weak: 40, hunt: 0.6, push: 0.8, range: 1.1, stay: [6, 22], crowd: 0.7, early: 16, start: [0.75, 0.1], cover: 0.35 },
  hider: { weight: 2, weak: 75, hunt: 0.05, push: 0.12, range: 0.5, stay: [45, 110], crowd: 0.1, early: 45, start: [0.3, 0], cover: 0.85 },
  sniper: { weight: 1, weak: 65, hunt: 0.2, push: 0.15, range: 1.3, stay: [35, 80], crowd: 0.2, early: 36, start: [0.4, 0.2], cover: 0.8 },
};

/** Distances at which a gun is good, the farthest at which it is used, and shots of one burst close by and far away. */
export interface BotGun { readonly near: number; readonly far: number; readonly most: number; readonly burst: readonly [number, number]; /** Seconds between two pulls of the trigger. */ readonly pull: number }
export const BOT_GUN: Readonly<Record<GunId, BotGun>> = {
  pistol: { near: 4, far: 20, most: 35, burst: [4, 2], pull: 0.28 },
  smg: { near: 3, far: 30, most: 55, burst: [11, 3], pull: 0 },
  rifle: { near: 8, far: 60, most: 115, burst: [8, 2], pull: 0 },
  carbine: { near: 7, far: 60, most: 115, burst: [9, 2], pull: 0 },
  shotgun: { near: 1, far: 12, most: 20, burst: [2, 1], pull: 0.9 },
  sniper: { near: 30, far: 160, most: 260, burst: [1, 1], pull: 1.6 },
};

export const SENSES = {
  /** Half angle of the field of view, and of what lies in its middle. */ cone: 1.05, centre: 0.45,
  /** Within this distance people are noticed at once, also a little behind. */ close: 5, closeCone: 1.9,
  /** Factors on the distance at which somebody is seen. */ crouched: 0.6, still: 0.8, shooting: 1.6, scope: 1.35,
  /** Least time to notice somebody. */ least: 0.12, /** Awareness lost per second out of sight. */ fade: 0.35,
  /** People looked at in one thought beside the target. */ looks: 3, /** Rays of all bots in one tick. */ rays: 26,
  /** Through a wall a noise is heard so much less far. */ wall: 0.55, /** Error of a heard direction (radians) and distance (share), near and at the limit. */ turnError: [0.1, 0.5], farError: [0.12, 0.4],
  /** A second noise that is not louder is not looked into for so long. */ deaf: 0.35, /** Seconds after which a noise is forgotten. */ remember: 9,
  /** A place where somebody was seen is forgotten after this. */ forget: 16, /** Seconds for which it keeps to leaving somebody alone. */ judged: 25,
} as const;

export const THINK = { /** Ticks between two thoughts: in a fight, near the player, elsewhere (hardly less, or those near the player would be sharper than the rest), in the air. */ fight: 6, near: 8, far: 9, air: 15, /** Metres. */ nearPlayer: 140 } as const;

export const NAV = {
  cell: 0.8, /** Metres beside the first circle that belong to the map of the bots. */ margin: 90, /** Free room beside walls (more than half a square, or thin walls slip between two squares) and beside courtyards. */ body: 0.42, yard: 1.2,
  /** Side of the square that a local search looks at, in cells, and the most cells it opens. */ window: 112, open: 2600,
  /** Metres that one climb is worth. */ climb: 5, /** Metres that stepping into a canal is worth, and how much slower it goes there. */ shore: 14, wade: 2.4, /** Goes across country when the road is so many times longer than the straight line. */ roundabout: 2.4, /** Up to this distance the way is searched without roads; a free straight line is taken up to `direct`. */ local: 42, direct: 110,
  /** Rests of the way count as walked at this distance. */ arrive: 0.7, /** Roads higher than this are bridges. */ bridge: 2.5,
  /** Seconds without getting on: jump, look for another way, give up. */ jump: 0.5, detour: 1.2, giveUp: 5,
} as const;

export const LANDING = {
  /** Metres per second of the glide, a little less than possible. */ glide: 7.6, /** Farthest place beside the line that it aims at. */ long: 310,
  /** Leaves the plane so many metres before the nearest point of the line. */ before: 45,
  /** People that a place of each kind takes before others avoid it. */ hot: 2, quiet: 1, crowdRadius: 110, /** Metres around the middle of a place where people come down. */ spread: 22,
} as const;

export const LOOTING = {
  /** How far a bot looks for things, first and when nothing is near. */ near: 45, wide: 110,
  /** Seconds for one thing, then something else is tried. */ patience: 14, /** Longest time spent on looting before it goes with what it has; a gun is needed in any case. */ longest: 210,
  /** Complete with so many rounds and bandages worth of healing. */ rounds: 70, heals: 3,
  /** Boxes and supply crates are visited up to this distance, and the chance to do it. */ crate: 130, crateChance: 0.4,
} as const;

export const FIGHT = {
  /** Shoots without looking through the sight up to here. */ hip: 7,
  /** Nobody lets others come nearer than this in peace. */ brush: 6,
  /** While it still looks for things it starts fewer fights: factor on the chance. */ busy: 0.12,
  /** Seconds in one way of moving. */ strafe: [0.5, 1.5], hold: [1.2, 3], peek: [1.4, 3.2], hide: [0.7, 2],
  /** Seconds it waits for somebody who went out of sight, before it goes there. */ wait: [1.5, 5],
  /** Without a gun: goes for people with the bat up to here. */ bat: 4.5, /** Runs from people closer than this. */ fear: 60,
  /** Grenade: distances, and time since the target went out of sight. */ toss: [9, 26], tossAfter: [0.8, 6], tossAgain: 9, /** Runs from a grenade closer than this. */ duck: 10,
  /** Reloads below this share when nobody is in sight. */ reload: 0.45, /** Metres to a wall it hides behind. */ cover: [2.4, 4.5, 7, 10.5], coverRays: 4,
  /** Drinks when the match is so far on. */ drinkFromPhase: 3, /** Seconds without an enemy before it treats itself. */ calm: 3.5,
} as const;

export const TALK = { /** Seconds between two messages of one bot and of all. */ own: 25, all: 9, /** Metres to the player. */ reach: 40, chance: { enemy: 0.12, need_heal: 0.25, zone: 0.12, thanks: 0.06, well_played: 0.3 } satisfies Partial<Record<CommsId, number>> } as const;
