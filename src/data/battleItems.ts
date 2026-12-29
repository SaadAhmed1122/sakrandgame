import type { ItemId, SlotIndex } from '../core/battle';
import type { Localized } from '../core/contracts';

export type ItemKind = 'gun' | 'throw' | 'heal' | 'ammo' | 'attach' | 'gear';
/** 1 common, 2 good, 3 rare, 4 best. */
export type ItemTier = 1 | 2 | 3 | 4;
export interface BattleItem {
  readonly name: Required<Localized>; readonly kind: ItemKind; readonly tier: ItemTier;
  /** Space one piece needs in the bag. Guns in their slots and armour that is worn need none. */ readonly weight: number;
  /** Most pieces in one stack. */ readonly stack: number;
}

const item = (kind: ItemKind, tier: ItemTier, weight: number, stack: number, en: string, ur: string, sd: string): BattleItem => ({ name: { en, ur, sd }, kind, tier, weight, stack });

export const BATTLE_ITEMS: Readonly<Record<ItemId, BattleItem>> = {
  pistol: item('gun', 1, 0, 1, 'Pistol', 'پستول', 'پستول'),
  smg: item('gun', 2, 0, 1, 'Submachine gun', 'سب مشین گن', 'سب مشين گن'),
  rifle: item('gun', 3, 0, 1, 'Assault rifle', 'اسالٹ رائفل', 'اسالٽ رائفل'),
  carbine: item('gun', 3, 0, 1, 'Carbine', 'کاربین', 'ڪاربين'),
  shotgun: item('gun', 2, 0, 1, 'Shotgun', 'شاٹ گن', 'شاٽ گن'),
  sniper: item('gun', 4, 0, 1, 'Sniper rifle', 'اسنائپر رائفل', 'اسنائپر رائفل'),

  frag: item('throw', 2, 12, 5, 'Grenade', 'دستی بم', 'دستي بم'),
  smoke: item('throw', 1, 10, 5, 'Smoke grenade', 'دھوئیں کا گولا', 'دونهين جو گولو'),
  stun: item('throw', 1, 10, 5, 'Stun grenade', 'چکرا دینے والا گولا', 'چڪرائيندڙ گولو'),

  bandage: item('heal', 1, 2, 10, 'Bandage', 'پٹی', 'پٽي'),
  first_aid: item('heal', 2, 10, 5, 'First aid kit', 'ابتدائی طبی امداد', 'ابتدائي طبي امداد'),
  med_kit: item('heal', 4, 20, 3, 'Medical kit', 'مکمل طبی کٹ', 'مڪمل طبي ڪٽ'),
  drink: item('heal', 1, 4, 5, 'Cold drink', 'ٹھنڈی بوتل', 'ٿڌي بوتل'),
  chai: item('heal', 2, 6, 5, 'Flask of tea', 'چائے کا تھرماس', 'چانهه جو ٿرماس'),

  ammo_light: item('ammo', 1, 0.4, 60, 'Light rounds', 'ہلکی گولیاں', 'هلڪيون گوليون'),
  ammo_heavy: item('ammo', 1, 0.5, 60, 'Heavy rounds', 'بھاری گولیاں', 'ڳريون گوليون'),
  ammo_shell: item('ammo', 1, 1.2, 20, 'Shells', 'کارتوس', 'ڪارتوس'),
  ammo_long: item('ammo', 2, 1, 20, 'Long-range rounds', 'دور مار گولیاں', 'پري مار گوليون'),

  scope2: item('attach', 2, 5, 1, '2x scope', '2x دوربین', '2x دوربين'),
  scope4: item('attach', 3, 5, 1, '4x scope', '4x دوربین', '4x دوربين'),
  muzzle: item('attach', 2, 5, 1, 'Silencer', 'سائلنسر', 'سائلنسر'),
  magazine: item('attach', 2, 5, 1, 'Large magazine', 'بڑا میگزین', 'وڏو ميگزين'),

  helmet1: item('gear', 1, 0, 1, 'Helmet, level 1', 'ہیلمٹ، درجہ 1', 'هيلمٽ، درجو 1'),
  helmet2: item('gear', 2, 0, 1, 'Helmet, level 2', 'ہیلمٹ، درجہ 2', 'هيلمٽ، درجو 2'),
  helmet3: item('gear', 4, 0, 1, 'Helmet, level 3', 'ہیلمٹ، درجہ 3', 'هيلمٽ، درجو 3'),
  vest1: item('gear', 1, 0, 1, 'Vest, level 1', 'حفاظتی جیکٹ، درجہ 1', 'حفاظتي جيڪيٽ، درجو 1'),
  vest2: item('gear', 2, 0, 1, 'Vest, level 2', 'حفاظتی جیکٹ، درجہ 2', 'حفاظتي جيڪيٽ، درجو 2'),
  vest3: item('gear', 4, 0, 1, 'Vest, level 3', 'حفاظتی جیکٹ، درجہ 3', 'حفاظتي جيڪيٽ، درجو 3'),
  pack1: item('gear', 1, 0, 1, 'Backpack, level 1', 'بستہ، درجہ 1', 'ٿيلهو، درجو 1'),
  pack2: item('gear', 2, 0, 1, 'Backpack, level 2', 'بستہ، درجہ 2', 'ٿيلهو، درجو 2'),
  pack3: item('gear', 3, 0, 1, 'Backpack, level 3', 'بستہ، درجہ 3', 'ٿيلهو، درجو 3'),
};

export const SLOT_NAMES: Readonly<Record<SlotIndex, Required<Localized>>> = {
  0: { en: 'First gun', ur: 'پہلی بندوق', sd: 'پهرين بندوق' },
  1: { en: 'Second gun', ur: 'دوسری بندوق', sd: 'ٻي بندوق' },
  2: { en: 'Pistol', ur: 'پستول', sd: 'پستول' },
  3: { en: 'Cricket bat', ur: 'کرکٹ کا بلا', sd: 'ڪرڪيٽ جو بيٽ' },
  4: { en: 'Throwables', ur: 'پھینکنے کی چیزیں', sd: 'اڇلائڻ جون شيون' },
};
