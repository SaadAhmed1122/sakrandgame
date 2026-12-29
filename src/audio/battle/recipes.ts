import type { GunId, NoiseEvent } from '../../core/battle';
import type { Layer, Recipe } from './synth';

/** All sounds of the battle, invented here. Seconds, Hz, and how loud each layer is against the others. */
const noise = (f: number, len: number, vol: number, more: Partial<Layer> = {}): Layer => ({ wave: 'noise', f, len, vol, ...more });
const tone = (f: number, to: number, len: number, vol: number, more: Partial<Layer> = {}): Layer => ({ wave: 'sine', f, to, len, vol, ...more });
const click = (at: number, f: number, vol: number): Layer[] => [noise(f, 0.022, vol, { at, pass: 'band', q: 1.6 }), tone(f * 0.42, f * 0.3, 0.03, vol * 0.5, { at })];

/** A shot close by: the crack of the muzzle, the body of the gun, the air that rolls away between the houses. */
interface Bang { crack: number; crackLen: number; body: readonly [number, number, number]; blast: readonly [number, number, number]; tail: number; tailVol: number; drive: number }
const bang = (b: Bang, echoes: NonNullable<Recipe['echoes']>, extra: readonly Layer[] = []): Recipe => ({
  layers: [
    noise(b.crack, b.crackLen, 1.1, { pass: 'high' }), tone(b.body[0], b.body[1], b.body[2], 1.3),
    noise(b.blast[0], b.blast[2], 1.5, { to: b.blast[1] }), noise(1300, b.tail, b.tailVol, { to: 240, attack: 0.02 }), ...extra,
  ], echoes, drive: b.drive, peak: 0.95,
});

const SHOTS: Readonly<Record<GunId, Recipe>> = {
  pistol: bang({ crack: 2100, crackLen: 0.03, body: [250, 95, 0.09], blast: [4200, 900, 0.1], tail: 0.4, tailVol: 0.35, drive: 1.6 }, [[0.07, 0.3], [0.15, 0.16]]),
  smg: bang({ crack: 2900, crackLen: 0.022, body: [290, 130, 0.06], blast: [5600, 1500, 0.07], tail: 0.26, tailVol: 0.3, drive: 1.4 }, [[0.06, 0.25]], [noise(3400, 0.02, 0.35, { at: 0.045, pass: 'band', q: 2 })]),
  rifle: bang({ crack: 1700, crackLen: 0.035, body: [165, 52, 0.17], blast: [3600, 480, 0.17], tail: 0.7, tailVol: 0.5, drive: 2.3 }, [[0.09, 0.34], [0.21, 0.2]]),
  carbine: bang({ crack: 3300, crackLen: 0.03, body: [215, 78, 0.11], blast: [6400, 850, 0.12], tail: 0.6, tailVol: 0.42, drive: 1.9 }, [[0.08, 0.32], [0.18, 0.18]]),
  shotgun: bang({ crack: 1100, crackLen: 0.05, body: [125, 40, 0.3], blast: [2600, 320, 0.3], tail: 0.8, tailVol: 0.6, drive: 2.8 }, [[0.1, 0.35], [0.24, 0.2]], [...click(0.46, 1700, 0.22), ...click(0.6, 2300, 0.24)]),
  sniper: bang({ crack: 2400, crackLen: 0.05, body: [140, 36, 0.32], blast: [5200, 300, 0.28], tail: 1.3, tailVol: 0.62, drive: 3 }, [[0.13, 0.42], [0.31, 0.3], [0.52, 0.18]]),
};

const step = (heel: number, thump: number, more: readonly Layer[] = []): Recipe => ({ layers: [noise(heel, 0.04, 0.8, { pass: 'band', q: 0.9 }), tone(thump, thump * 0.55, 0.07, 0.6), ...more], peak: 0.8 });
export type Ground = NonNullable<NoiseEvent['surface']>;
const STEPS: Readonly<Record<Ground, Recipe>> = {
  asphalt: step(1500, 140, [noise(4200, 0.05, 0.16, { at: 0.012, pass: 'high' })]),
  brick: step(2300, 165, [noise(5200, 0.07, 0.24, { at: 0.02, pass: 'high' }), noise(1900, 0.02, 0.3, { at: 0.055, pass: 'band' })]),
  dirt: step(480, 105, [noise(900, 0.1, 0.5, { at: 0.01, pass: 'band', attack: 0.015 })]),
  field: { layers: [noise(2700, 0.17, 0.7, { pass: 'band', attack: 0.045 }), noise(4300, 0.12, 0.45, { at: 0.07, pass: 'band', attack: 0.03 }), tone(90, 55, 0.08, 0.5, { at: 0.02 })], peak: 0.7 },
  water: { layers: [noise(850, 0.24, 1, { to: 420, pass: 'band', attack: 0.012 }), noise(3200, 0.16, 0.35, { at: 0.03, pass: 'band' }), tone(380, 820, 0.07, 0.3, { at: 0.07 }), tone(520, 1050, 0.05, 0.22, { at: 0.13 })], peak: 0.8 },
  metal: { layers: [noise(2600, 0.03, 0.7, { pass: 'band' }), tone(410, 402, 0.2, 0.5), tone(973, 965, 0.16, 0.32), tone(1630, 1622, 0.1, 0.2), tone(120, 70, 0.07, 0.5)], peak: 0.8 },
  roof: { layers: [tone(98, 58, 0.13, 1), noise(620, 0.09, 0.7, { pass: 'band', q: 1.3 }), noise(3000, 0.03, 0.18, { pass: 'high' })], peak: 0.85 },
};

const OTHER = {
  shot_far: { layers: [tone(105, 44, 0.24, 1), noise(900, 0.24, 1.1, { to: 220 }), noise(520, 1.1, 0.7, { to: 130, attack: 0.05 })], echoes: [[0.19, 0.6], [0.43, 0.4]], drive: 1.5, peak: 0.9 },
  shot_soft: { layers: [noise(1500, 0.07, 1, { to: 420 }), tone(170, 85, 0.06, 0.6), noise(2600, 0.02, 0.3, { at: 0.04, pass: 'band', q: 2 })], peak: 0.8 },
  /** The small thunder of a bullet faster than sound. It arrives before the report. */
  crack: { layers: [noise(3000, 0.016, 1.3, { pass: 'high' }), noise(1500, 0.05, 0.5, { to: 700, pass: 'band' })], echoes: [[0.05, 0.25]], drive: 1.6, peak: 0.9 },
  whiz: { layers: [noise(4600, 0.17, 1, { to: 1300, pass: 'band', q: 3.5, attack: 0.05 }), noise(6500, 0.1, 0.35, { pass: 'high', attack: 0.04 })], peak: 0.8 },
  reload: { layers: [...click(0, 1500, 0.7), noise(2400, 0.12, 0.16, { at: 0.12, pass: 'band', attack: 0.04 }), ...click(0.5, 1100, 1), ...click(0.86, 2100, 0.8), ...click(0.97, 1600, 1)], peak: 0.7 },
  dry: { layers: click(0, 2700, 1), peak: 0.6 },
  swing: { layers: [noise(420, 0.24, 1, { to: 1500, pass: 'band', q: 1.4, attack: 0.09 })], peak: 0.7 },
  hit: { layers: [tone(165, 68, 0.09, 1), noise(850, 0.06, 0.8)], peak: 0.8 },
  impact_wall: { layers: [noise(2500, 0.03, 1, { pass: 'high' }), noise(900, 0.08, 0.8, { pass: 'band' }), noise(3600, 0.02, 0.3, { at: 0.07, pass: 'band' }), noise(4100, 0.015, 0.22, { at: 0.12, pass: 'band' })], peak: 0.8 },
  impact_ground: { layers: [tone(120, 60, 0.07, 0.7), noise(700, 0.12, 1, { to: 300 })], peak: 0.75 },
  impact_metal: { layers: [noise(3200, 0.02, 0.9, { pass: 'high' }), tone(1480, 1460, 0.24, 0.5), tone(2510, 2480, 0.16, 0.35)], peak: 0.75 },
  impact_water: { layers: [noise(1100, 0.16, 1, { to: 500, pass: 'band' }), tone(300, 900, 0.07, 0.4, { at: 0.04 })], peak: 0.7 },
  explosion: { layers: [noise(1500, 0.05, 1.2, { pass: 'high' }), tone(92, 27, 0.6, 1.7), noise(2800, 0.55, 1.6, { to: 170 }), noise(700, 1.7, 0.7, { to: 90, attack: 0.03 }), noise(3100, 0.03, 0.2, { at: 0.5, pass: 'band' }), noise(2700, 0.03, 0.16, { at: 0.72, pass: 'band' })], echoes: [[0.16, 0.4], [0.37, 0.26]], drive: 2.6, peak: 0.98 },
  stun: { layers: [noise(3600, 0.04, 1.3, { pass: 'high' }), tone(320, 110, 0.12, 1), noise(5200, 0.2, 1, { to: 900 })], echoes: [[0.09, 0.35], [0.2, 0.2]], drive: 1.8, peak: 0.95 },
  /** Two soft tones close together, not one hard one: it says "you cannot hear", it must not hurt. */
  ears: { layers: [tone(2350, 2300, 1.4, 0.5, { attack: 0.12 }), tone(2363, 2320, 1.4, 0.4, { attack: 0.12 })], peak: 0.3 },
  smoke: { layers: [tone(240, 120, 0.05, 0.5), noise(3400, 1.7, 1, { to: 2100, pass: 'band', q: 0.8, attack: 0.12 })], peak: 0.6 },
  pin: { layers: [...click(0, 3000, 0.7), tone(3150, 3100, 0.14, 0.35, { at: 0.03 })], peak: 0.5 },
  bounce: { layers: [...click(0, 1250, 1), tone(720, 690, 0.08, 0.5), ...click(0.11, 1400, 0.35)], peak: 0.7 },
  chute: { layers: [tone(85, 48, 0.22, 1), noise(500, 0.5, 1.2, { to: 260, attack: 0.03 }), noise(900, 0.1, 0.5, { at: 0.26, pass: 'band' }), noise(1000, 0.1, 0.35, { at: 0.4, pass: 'band' })], peak: 0.85 },
  land: { layers: [tone(105, 48, 0.14, 1), noise(520, 0.14, 0.9), noise(1700, 0.06, 0.25, { at: 0.09, pass: 'band' })], peak: 0.85 },
  crate: { layers: [tone(78, 36, 0.3, 1.2), noise(700, 0.22, 1, { to: 260 }), noise(1500, 0.05, 0.5, { at: 0.12, pass: 'band', q: 2 }), noise(1150, 0.06, 0.4, { at: 0.24, pass: 'band', q: 2 })], echoes: [[0.12, 0.3]], drive: 1.3, peak: 0.9 },
  pickup: { layers: [noise(1900, 0.09, 0.5, { pass: 'band', attack: 0.025 }), ...click(0.08, 1300, 0.8)], peak: 0.5 },
  heal: { layers: [noise(2300, 0.22, 0.7, { pass: 'band', attack: 0.07 }), noise(3300, 0.12, 0.6, { at: 0.3, to: 4600, pass: 'band', attack: 0.02 }), noise(1900, 0.2, 0.5, { at: 0.5, pass: 'band', attack: 0.06 })], peak: 0.5 },
  tick: { layers: [tone(1750, 1500, 0.045, 1), noise(4000, 0.012, 0.6, { pass: 'high' })], peak: 0.6 },
  tick_armour: { layers: [tone(980, 940, 0.08, 1), tone(2240, 2200, 0.05, 0.4)], peak: 0.6 },
  tick_out: { layers: [tone(1320, 1310, 0.07, 1), tone(1980, 1960, 0.16, 0.9, { at: 0.075 })], peak: 0.6 },
  hurt: { layers: [tone(130, 50, 0.16, 1.2), noise(600, 0.1, 0.8)], peak: 0.85 },
  zone_burn: { layers: [tone(210, 185, 0.3, 1, { attack: 0.04 }), noise(1200, 0.22, 0.3, { pass: 'band', attack: 0.05 })], peak: 0.5 },
  zone_soon: { layers: [tone(392, 392, 0.34, 1, { attack: 0.02 }), tone(523, 523, 0.5, 1, { at: 0.26, attack: 0.02 })], peak: 0.55 },
  zone_shrinking: { layers: [0, 0.34, 0.68].flatMap((at) => [tone(330, 494, 0.32, 1, { at, attack: 0.03 }), tone(165, 247, 0.32, 0.6, { at, attack: 0.03 })]), peak: 0.6 },
  zone_closed: { layers: [tone(494, 330, 0.7, 1, { attack: 0.03 }), tone(247, 165, 0.7, 0.6, { attack: 0.03 })], peak: 0.5 },
  won: { layers: [392, 494, 587, 784, 988].flatMap((f, i) => [tone(f, f, i === 4 ? 1.5 : 0.4, 1, { at: i * 0.15, attack: 0.01 }), tone(f * 2, f * 2, 0.35, 0.3, { at: i * 0.15, attack: 0.01 })]), peak: 0.7 },
  lost: { layers: [392, 349, 294].map((f, i) => tone(f, f * 0.99, i === 2 ? 1.2 : 0.5, 1, { at: i * 0.27, attack: 0.03 })), peak: 0.55 },
  chirp: { layers: [tone(880, 1175, 0.05, 1, { attack: 0.006 }), noise(2600, 0.05, 0.25, { at: 0.04, pass: 'band' })], peak: 0.4 },
} satisfies Record<string, Recipe>;

export type SoundId = keyof typeof OTHER | `shot_${GunId}` | `step_${Ground}_${0 | 1}`;
const list: [string, Recipe][] = Object.entries(OTHER);
for (const [id, r] of Object.entries(SHOTS)) list.push([`shot_${id}`, r]);
for (const [id, r] of Object.entries(STEPS)) list.push([`step_${id}_0`, r], [`step_${id}_1`, r]);
export const RECIPES = Object.fromEntries(list) as Readonly<Record<SoundId, Recipe>>;
export const SOUND_IDS = Object.keys(RECIPES) as readonly SoundId[];

/** Without strings put together during a fight. */
export const SHOT_SOUND: Readonly<Record<GunId, SoundId>> = { pistol: 'shot_pistol', smg: 'shot_smg', rifle: 'shot_rifle', carbine: 'shot_carbine', shotgun: 'shot_shotgun', sniper: 'shot_sniper' };
/** Small guns sound higher, also from afar and through a silencer. */
export const SHOT_PITCH: Readonly<Record<GunId, number>> = { pistol: 1.25, smg: 1.35, rifle: 0.95, carbine: 1.08, shotgun: 0.82, sniper: 0.75 };
export const STEP_SOUND: Readonly<Record<Ground, readonly [SoundId, SoundId]>> = {
  asphalt: ['step_asphalt_0', 'step_asphalt_1'], brick: ['step_brick_0', 'step_brick_1'], dirt: ['step_dirt_0', 'step_dirt_1'], field: ['step_field_0', 'step_field_1'],
  water: ['step_water_0', 'step_water_1'], metal: ['step_metal_0', 'step_metal_1'], roof: ['step_roof_0', 'step_roof_1'],
};
