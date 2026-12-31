import type { CityJson } from '../core/contracts';

/** What shops can sell. The order is the one of the photographs in scripts/blender/goods/trades.py. */
export const TRADES = ['cloth', 'garments', 'shoes', 'jewels', 'medicine', 'mobiles', 'crockery', 'spices', 'general', 'sweets', 'books', 'cosmetics', 'ajrak', 'hardware', 'food', 'office'] as const;
export type Trade = (typeof TRADES)[number];

/** Trades of the first signboards, in the order of the list in scripts/tools/make_signs.py. */
const INVENTED: readonly Trade[] = [
  'garments', 'general', 'books', 'hardware', 'medicine', 'mobiles', 'cloth', 'mobiles', 'food', 'general', 'general', 'spices', 'medicine', 'general', 'general', 'garments',
  'mobiles', 'general', 'food', 'cloth', 'shoes', 'cosmetics', 'mobiles', 'jewels', 'cosmetics', 'shoes', 'garments', 'general', 'hardware', 'hardware', 'mobiles', 'cloth',
  'cloth', 'ajrak', 'sweets', 'food', 'garments', 'sweets', 'hardware', 'cosmetics', 'food', 'spices', 'hardware', 'office', 'office', 'office', 'crockery', 'hardware',
  'crockery', 'hardware', 'crockery', 'garments', 'books', 'food', 'spices', 'food', 'hardware', 'general', 'books', 'hardware', 'spices', 'general', 'hardware', 'office',
];
/** Boards of the first list that belong to real shops as well; the same list is in scripts/data/compile_city.py. */
const REAL_TOO: ReadonlySet<number> = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 27, 28]);
/** Does this board belong to a shop that exists in Sakrand? All boards after the first list do. */
export const isRealShop = (sign: number): boolean => sign >= INVENTED.length || REAL_TOO.has(sign);

/** The name says more than the kind of place: a "market" can sell shoes. */
const BY_NAME: readonly (readonly [RegExp, Trade])[] = [
  [/shoe|boot/i, 'shoes'], [/jewel|sarafa|gold/i, 'jewels'], [/book|station/i, 'books'], [/tailor|garment|boutique|dress/i, 'garments'], [/cosmetic|bangle|beauty/i, 'cosmetics'],
  [/sweet|baker/i, 'sweets'], [/crockery|steel|utensil/i, 'crockery'], [/pansar|spice|kiryana|karyana/i, 'spices'], [/hardware|paint|electric|auto|motor/i, 'hardware'], [/ajrak|topi/i, 'ajrak'],
];
const BY_KIND: Readonly<Record<string, Trade>> = {
  grocery: 'general', food: 'food', clothes: 'cloth', mobile: 'mobiles', medical: 'medicine', clinic: 'medicine', market: 'general', workshop: 'hardware',
};

export function tradeOf(name: string, kind: string): Trade {
  return BY_NAME.find(([re]) => re.test(name))?.[1] ?? BY_KIND[kind] ?? 'office';
}

/** The photograph for every signboard, counted from 1. */
export function goodsBySign(shops: CityJson['shops']): ReadonlyMap<number, number> {
  const out = new Map(INVENTED.map((t, sign) => [sign, TRADES.indexOf(t) + 1]));
  for (const s of shops) if (s.sign >= INVENTED.length) out.set(s.sign, TRADES.indexOf(tradeOf(s.name, s.kind)) + 1);
  return out;
}
