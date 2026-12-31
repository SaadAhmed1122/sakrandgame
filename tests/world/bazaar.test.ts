import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { CityJson } from '../../src/core/contracts';
import { CLOCK } from '../../src/data/balance';
import { goodsBySign, isRealShop, TRADES, tradeOf } from '../../src/data/shopGoods';
import { restsToday, shopOpen, shopSeed, SHUTTERS, tradeAt } from '../../src/data/shopHours';

const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson, goods = goodsBySign(json.shops);
/** The lanes under the cloth roofs. */
const roofs = ['PROP_BazaarRoof', 'PROP_BazaarRoofB'].flatMap((n) => json.instances[n] ?? []);
const lane = Object.entries(json.instances).filter(([n]) => n.startsWith('BLDG_Shop_')).flatMap(([name, rows]) => rows.map((r) => ({ name, r })))
  .filter(({ r }) => roofs.some((q) => Math.hypot(q[0] - r[0], q[1] - r[1]) < 6));

test('every signboard in the town has a trade with a photograph', () => {
  for (const [name, rows] of Object.entries(json.instances)) if (name.startsWith('BLDG_Shop_')) for (const r of rows) {
    const cell = goods.get(r[4]);
    expect(cell, `${name} with board ${r[4]}`).toBeGreaterThanOrEqual(1); expect(cell).toBeLessThanOrEqual(TRADES.length);
  }
  for (const r of json.instances.PROP_WallStall ?? []) expect(r[4]).toBeLessThan(TRADES.length);
});

test('the board of a real shop hangs only once', () => {
  const seen = new Map<number, number>();
  for (const [name, rows] of Object.entries(json.instances)) if (name.startsWith('BLDG_Shop_')) for (const r of rows) if (isRealShop(r[4])) seen.set(r[4], (seen.get(r[4]) ?? 0) + 1);
  expect(seen.size).toBeGreaterThan(100);
  expect([...seen].filter(([, n]) => n > 1)).toEqual([]);
});

test('real shops sell what their name says', () => {
  expect(tradeOf('Gotam Shoes', 'market')).toBe('shoes'); expect(tradeOf('Adil Medical Store', 'medical')).toBe('medicine');
  expect(tradeOf('Somebody', 'grocery')).toBe('general'); expect(tradeOf('Town Office', 'office')).toBe('office');
});

test('neighbours in the bazaar differ', () => {
  expect(lane.length).toBeGreaterThan(120);
  let pairs = 0, same = 0, board = 0;
  lane.forEach((a, i) => lane.forEach((b, j) => {
    if (j <= i || Math.hypot(a.r[0] - b.r[0], a.r[1] - b.r[1]) > 4.5) return;
    pairs++; if (a.name === b.name) same++; if (a.r[4] === b.r[4]) board++;
  }));
  process.stdout.write(`bazaar: ${lane.length} shops, ${pairs} neighbours, ${same} with the same front, ${board} with the same board\n`);
  expect(same / pairs).toBeLessThan(0.05); expect(board).toBe(0);
});

test('real shops are open at noon, some invented ones stay closed', () => {
  const rest = lane.filter(({ r }) => shopOpen(shopSeed(r[0], r[1]), isRealShop(r[4]), 12 * 60) === 0);
  expect(rest.every(({ r }) => !isRealShop(r[4]))).toBe(true);
  expect(rest.length).toBeGreaterThan(3); expect(rest.length).toBeLessThan(lane.length * 0.25);
  for (let seed = 0; seed < 60; seed++) { expect(restsToday(seed, true)).toBe(false); expect(shopOpen(seed, true, 12 * 60)).toBe(1); expect(shopOpen(seed, true, 3 * 60)).toBe(0); }
});

test('the light of the goods follows the opening hours', () => {
  expect(tradeAt(12 * 60)).toBe(1); expect(tradeAt(3 * 60)).toBe(0); expect(tradeAt(20 * 60)).toBe(1); expect(tradeAt(CLOCK.nightBazaarClose)).toBe(0);
  expect(tradeAt(CLOCK.open - 1)).toBeGreaterThan(0);
});

test('every opening lies inside the front of its shop', () => {
  for (const [name, list] of Object.entries(SHUTTERS)) for (const [x0, x1, z0, z1] of list) {
    expect(x0, name).toBeGreaterThan(-2); expect(x1, name).toBeLessThan(2); expect(x1 - x0).toBeGreaterThan(1); expect(z1 - z0).toBeGreaterThan(1);
    expect(json.instances[name]?.length).toBeGreaterThan(0);
  }
});
