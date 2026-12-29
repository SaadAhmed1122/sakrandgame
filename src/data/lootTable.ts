import type { AmmoId, GunId, ItemId } from '../core/battle';

/** Where a group of things lies decides how good it is. */
export type Richness = 'poor' | 'normal' | 'rich';
export type GroupKind = 'gun' | 'ammo' | 'armour' | 'pack' | 'heal' | 'throw' | 'attach';
type Weights<T> = readonly (readonly [T, number])[];

export const GROUPS: Readonly<Record<Richness, Weights<GroupKind>>> = {
  poor: [['gun', 20], ['ammo', 8], ['armour', 26], ['pack', 8], ['heal', 31], ['throw', 5], ['attach', 2]],
  normal: [['gun', 23], ['ammo', 7], ['armour', 26], ['pack', 8], ['heal', 27], ['throw', 5], ['attach', 4]],
  rich: [['gun', 28], ['ammo', 6], ['armour', 24], ['pack', 8], ['heal', 21], ['throw', 6], ['attach', 7]],
};

export const GUNS: Readonly<Record<Richness, Weights<GunId>>> = {
  poor: [['pistol', 42], ['smg', 24], ['shotgun', 20], ['rifle', 8], ['carbine', 6]],
  normal: [['pistol', 24], ['smg', 28], ['shotgun', 18], ['rifle', 18], ['carbine', 11], ['sniper', 1]],
  rich: [['pistol', 10], ['smg', 26], ['shotgun', 14], ['rifle', 28], ['carbine', 18], ['sniper', 4]],
};
export const ARMOUR: Readonly<Record<Richness, Weights<ItemId>>> = {
  poor: [['helmet1', 45], ['vest1', 45], ['helmet2', 5], ['vest2', 5]],
  normal: [['helmet1', 36], ['vest1', 38], ['helmet2', 13], ['vest2', 13]],
  rich: [['helmet1', 24], ['vest1', 26], ['helmet2', 24], ['vest2', 24], ['helmet3', 1], ['vest3', 1]],
};
export const PACKS: Readonly<Record<Richness, Weights<ItemId>>> = {
  poor: [['pack1', 90], ['pack2', 10]], normal: [['pack1', 70], ['pack2', 28], ['pack3', 2]], rich: [['pack1', 45], ['pack2', 48], ['pack3', 7]],
};
export const HEALS: Readonly<Record<Richness, Weights<ItemId>>> = {
  poor: [['bandage', 70], ['drink', 18], ['chai', 8], ['first_aid', 4]],
  normal: [['bandage', 64], ['drink', 15], ['chai', 9], ['first_aid', 12]],
  rich: [['bandage', 54], ['drink', 14], ['chai', 10], ['first_aid', 20], ['med_kit', 2]],
};
export const THROWS: Weights<ItemId> = [['frag', 45], ['smoke', 33], ['stun', 22]];
export const ATTACHMENTS: Weights<ItemId> = [['scope2', 40], ['scope4', 10], ['muzzle', 25], ['magazine', 25]];
export const LOOSE_AMMO: Weights<AmmoId> = [['ammo_light', 46], ['ammo_heavy', 36], ['ammo_shell', 14], ['ammo_long', 4]];

/** Rounds that fit a gun. */
export const GUN_AMMO: Readonly<Record<GunId, AmmoId>> = { pistol: 'ammo_light', smg: 'ammo_light', rifle: 'ammo_heavy', carbine: 'ammo_heavy', shotgun: 'ammo_shell', sniper: 'ammo_long' };
/** Pieces in one find on the ground; everything else lies there once. */
export const PILE: Readonly<Partial<Record<ItemId, number>>> = { ammo_light: 40, ammo_heavy: 40, ammo_shell: 12, ammo_long: 10, bandage: 5 };
/** Piles of fitting rounds beside a gun. */
export const PILES_BESIDE_GUN = 2;

/** Every supply crate: all of `always`, and one of each group in `oneOf`. */
export const SUPPLY_CONTENT: { readonly always: readonly (readonly [ItemId, number])[]; readonly guns: readonly GunId[]; readonly oneOf: readonly (readonly ItemId[])[] } = {
  always: [['scope4', 1], ['med_kit', 1], ['chai', 2]],
  guns: ['sniper', 'carbine'],
  oneOf: [['helmet3', 'vest3'], ['pack3', 'vest3', 'helmet3'], ['muzzle', 'magazine'], ['frag', 'smoke']],
};
export const SUPPLY_PILES = 3;

/** Open landmarks: half width and depth of the lot behind its front line, and how many groups lie in it. Shrines and mosques are never listed. */
export const LANDMARK_LOOT: Readonly<Record<string, { half: number; depth: number; groups: number }>> = {
  LANDMARK_AlSafe: { half: 12, depth: 18, groups: 5 }, LANDMARK_Bank: { half: 9, depth: 15, groups: 3 }, LANDMARK_BrickKiln: { half: 28, depth: 49, groups: 14 },
  LANDMARK_BusTerminal: { half: 17, depth: 28, groups: 9 }, LANDMARK_CivilHospital: { half: 30, depth: 40, groups: 14 }, LANDMARK_CricketGround: { half: 38, depth: 76, groups: 12 },
  LANDMARK_FamilyHouse: { half: 8, depth: 16, groups: 4 }, LANDMARK_FlourMill: { half: 33, depth: 60, groups: 14 }, LANDMARK_FruitMarket: { half: 23, depth: 32, groups: 10 },
  LANDMARK_FuelStation: { half: 17, depth: 28, groups: 5 }, LANDMARK_Garage: { half: 11, depth: 18, groups: 5 }, LANDMARK_GridStation: { half: 20, depth: 34, groups: 7 },
  LANDMARK_MallahHouse: { half: 8, depth: 14, groups: 4 }, LANDMARK_Office: { half: 11, depth: 18, groups: 4 }, LANDMARK_PoliceStation: { half: 13, depth: 22, groups: 7 },
  LANDMARK_SabziMandi: { half: 15, depth: 22, groups: 7 }, LANDMARK_SakrandJunction: { half: 22, depth: 26, groups: 9 }, LANDMARK_School: { half: 18, depth: 30, groups: 7 },
  LANDMARK_SugarMill: { half: 104, depth: 149, groups: 36 }, LANDMARK_University: { half: 64, depth: 89, groups: 26 }, LANDMARK_WhiteRose: { half: 13, depth: 24, groups: 5 },
};
/** Things in the street that people leave something beside. */
export const LOOT_PROPS: readonly string[] = [
  'PROP_FruitStall', 'PROP_VegCart', 'PROP_Handcart', 'PROP_CrateStack', 'PROP_SackPile', 'PROP_DrinkCrates', 'PROP_Charpoy', 'PROP_BrickPile', 'PROP_WaterDrums', 'PROP_ClothStall', 'PROP_QingqiRow',
];

export const LOOT = {
  /** Things on the ground at the start. The last groups fill up to this. */ target: 1180,
  propGroups: 110, /** Roofs that can be climbed, and roofs only for those who land there. */ roofGroups: 45, highRoofGroups: 14,
  /** Share of houses among the walls that get loot; the rest are shops, which stand mostly in the bazaar. */ houseShare: 0.62,
  /** Metres between two groups. */ gap: 9, landmarkGap: 4,
  /** Distance from a wall, and between things of one group. */ wallGap: 1, spread: 0.85,
  clearRadius: 0.5, clearHeight: 1.8, closedMargin: 2, waterGap: 1.5,
  /** Free strip in the middle of a road, as a share of its width. */ roadShare: 0.3, roadMin: 1.2,
  /** Around busy places everything is richer; beyond this share of the first circle it is poorer. */ richRadius: 45, outskirts: 0.74,
  /** Edges up to here make a roof count as easy to reach; BODY.climb is a little higher. */ climb: 1.5,
  /** Arm's length, and the difference in height it bridges. */ reach: 2.4, reachUp: 1.6,
  pickupReach: 14, spots: 24, /** For bots, one tier is worth this many metres. */ tierMetres: 9,
} as const;

export const RICH_PLACES: readonly string[] = ['bazaar', 'market', 'chowk', 'landmark', 'campus', 'industry'];
