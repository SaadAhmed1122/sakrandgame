import type { BagView, BattleView, FighterStatus, FighterView, ItemId, LootView } from '../../../src/core/battle';
import { makePose, type CityService, type Pose } from '../../../src/core/contracts';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type FakeBattle = Omit<Mutable<BattleView>, 'me'> & { me: FighterStatus };

const loot = (id: number, item: ItemId, count: number, p: Pose, i: number): LootView => ({ id, item, count, x: p.x + 1 + i * 0.3, y: p.y, z: p.z + 1, yaw: 0 });
export const fullBag = (): BagView => ({
  guns: [{ id: 'rifle', mag: 23, mode: 'auto', scope: 'scope2', muzzle: true, magazine: false }, { id: 'sniper', mag: 5, mode: 'single', scope: 'scope4', muzzle: false, magazine: false }, { id: 'pistol', mag: 12, mode: 'single', scope: null, muzzle: false, magazine: false }],
  slot: 0, throwId: 'frag', helmet: { level: 2, left: 0.62 }, vest: { level: 3, left: 0.18 }, pack: 2,
  items: [{ id: 'ammo_heavy', count: 120 }, { id: 'ammo_long', count: 25 }, { id: 'ammo_light', count: 60 }, { id: 'bandage', count: 5 }, { id: 'first_aid', count: 2 }, { id: 'chai', count: 3 }, { id: 'frag', count: 2 }, { id: 'smoke', count: 1 }, { id: 'muzzle', count: 1 }], load: 168, room: 220,
});

/** Made-up values, everything at once: the fullest picture the interface has to hold. */
export function fakeBattle(city: CityService, p: Pose): FakeBattle {
  const names = new Map([[1, 'You'], [2, 'Bashir'], [3, 'Shahnawaz'], [4, 'Zulfiqar']]);
  const near = [loot(11, 'med_kit', 1, p, 0), loot(12, 'ammo_heavy', 30, p, 1), loot(13, 'carbine', 1, p, 2), loot(14, 'vest3', 1, p, 3), loot(15, 'smoke', 2, p, 4), loot(16, 'drink', 1, p, 5)];
  const y = city.groundHeight(p.x, p.z);
  return {
    phase: 'play', seconds: 431, alive: 23, total: 40, kills: 3,
    zone: { blue: { x: p.x + 60, z: p.z - 40, r: 210 }, white: { x: p.x + 190, z: p.z - 60, r: 90 }, phase: 3, phases: 7, shrinking: false, seconds: 74, damage: 1 },
    me: { health: 68, boost: 55, mode: 'ground', altitude: 0, ads: false, scope: 1, spread: 0.02, reloading: 0, using: null, bag: fullBag(), stunned: 0, outside: false, kickYaw: 0, kickPitch: 0 },
    near, loot: near,
    crates: [{ id: 1, pose: makePose(p.x + 45, y, p.z + 50, 0), kind: 'supply', landed: true, smoke: true, opened: false }],
    planes: [{ pose: makePose(p.x - 60, 260, p.z + 20, 1), from: { x: p.x - 700, y: 260, z: p.z - 400 }, to: { x: p.x + 700, y: 260, z: p.z + 500 }, carrying: 'supply' }],
    thrown: [], clouds: [], pings: [{ id: 1, x: p.x + 70, y, z: p.z - 30, kind: 'enemy', left: 8 }], names, watching: null, winner: null, result: null,
  };
}

export function fakeFighters(p: Pose): FighterView[] {
  return [2, 3, 4].map((id, i) => ({ id, char: 'man_ajrak', cloth: i, pose: makePose(p.x + Math.sin(p.yaw) * (9 + i * 5) + i * 2 - 3, p.y, p.z + Math.cos(p.yaw) * (9 + i * 5), p.yaw + 3), anim: 'idle', animRate: 1, visible: true, carrying: null, gun: 'rifle', helmet: 1, vest: 1, pack: 1, chute: false }));
}
