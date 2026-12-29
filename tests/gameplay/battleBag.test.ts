import { describe, expect, it } from 'vitest';
import { AMMO_IDS, ATTACH_IDS, GEAR_IDS, GUN_IDS, HEAL_IDS, THROW_IDS, type ItemId } from '../../src/core/battle';
import { BATTLE_ITEMS } from '../../src/data/battleItems';
import { WEAPONS } from '../../src/data/weapons';
import { createBag } from '../../src/gameplay/battle/inventory/bag';
import type { Bag, Drop } from '../../src/gameplay/battle/types';
import { Rng } from '../../src/gameplay/random';
import { battle } from './battleRig';

const ALL: readonly ItemId[] = [...GUN_IDS, ...THROW_IDS, ...HEAL_IDS, ...AMMO_IDS, ...ATTACH_IDS, ...GEAR_IDS];
type Sums = Partial<Record<ItemId, number>>;
const plus = (s: Sums, id: ItemId, n: number): void => { s[id] = (s[id] ?? 0) + n; };
/** Everything in the bag, with attachments on guns; rounds in a gun count as rounds. */
function contents(b: Bag): Sums {
  const s: Sums = {};
  for (const it of b.items) plus(s, it.id, it.count);
  for (const g of b.guns) if (g) { plus(s, g.id, 1); plus(s, WEAPONS[g.id].ammo, g.mag); if (g.scope) plus(s, g.scope, 1); if (g.muzzle) plus(s, 'muzzle', 1); if (g.magazine) plus(s, 'magazine', 1); }
  if (b.helmet) plus(s, `helmet${b.helmet.level}`, 1);
  if (b.vest) plus(s, `vest${b.vest.level}`, 1);
  if (b.pack) plus(s, `pack${b.pack}`, 1);
  return s;
}
const count = (s: Sums, d: Drop, sign: number): void => { plus(s, d.id, sign * d.count); if ((GUN_IDS as readonly string[]).includes(d.id)) { const w = WEAPONS[d.id as 'rifle']; plus(s, w.ammo, sign * (d.state?.mag ?? w.mag)); } };
const clean = (s: Sums): Sums => Object.fromEntries(Object.entries(s).filter(([, n]) => n !== 0));

describe('bag', () => {
  it('has room for 100, more with a pack, and gives back what does not fit', () => {
    const b = createBag();
    expect(b.add('med_kit', 6)).toEqual({ taken: 5, dropped: [{ id: 'med_kit', count: 1 }] });
    expect(b).toMatchObject({ load: 100, room: 100 }); expect(b.fits('ammo_light', 10)).toBe(0); expect(b.fits('rifle', 1)).toBe(1);
    b.add('pack2', 1);
    expect(b.room).toBe(200); expect(b.fits('ammo_light', 1000)).toBe(250);
    b.add('ammo_light', 250);
    expect(b.items.filter((i) => i.id === 'ammo_light').map((i) => i.count)).toEqual([60, 60, 60, 60, 10]);
    expect(b.remove('pack2', 1)).toBe(0);
    const { dropped } = b.add('pack1', 1);
    expect(dropped[0]).toEqual({ id: 'pack2', count: 1 }); expect(b.load).toBeLessThanOrEqual(150); expect(dropped.length).toBeGreaterThan(1);
  });

  it('puts guns into their places and swaps the one in hand', () => {
    const b = createBag();
    b.add('pistol', 1); expect(b.slot).toBe(2);
    b.add('rifle', 1); b.add('smg', 1, { mag: 7 });
    expect(b.guns.map((g) => g?.id)).toEqual(['rifle', 'smg', 'pistol']); expect(b.guns[0]!.mag).toBe(30); expect(b.guns[1]!.mag).toBe(7);
    b.slot = 1;
    expect(b.add('sniper', 1).dropped).toEqual([{ id: 'smg', count: 1, state: { mag: 7 } }]);
    expect(b.dropGun(1)).toEqual([{ id: 'sniper', count: 1, state: { mag: 5 } }]); expect(b.slot).toBe(0); expect(b.dropGun(1)).toEqual([]);
  });

  it('attaches what fits, keeps the rest, and takes it along to the next gun', () => {
    const b = createBag();
    b.add('scope2', 1); b.add('muzzle', 1); expect(b.count('scope2')).toBe(1);
    b.add('shotgun', 1); expect(b.guns[0]).toMatchObject({ scope: null, muzzle: false }); expect(b.count('scope2')).toBe(1);
    b.add('rifle', 1); expect(b.guns[1]).toMatchObject({ scope: 'scope2', muzzle: true }); expect(b.load).toBe(0);
    b.add('scope4', 1); expect(b.guns[1]!.scope).toBe('scope4'); expect(b.count('scope2')).toBe(1);
    b.slot = 1; b.add('carbine', 1); expect(b.guns[1]).toMatchObject({ id: 'carbine', scope: 'scope4', muzzle: true });
  });

  it('wants what helps, and does not change armour to and fro', () => {
    const b = createBag();
    expect(b.wants('rifle')).toBe(true); expect(b.wants('ammo_heavy')).toBe(false);
    b.add('rifle', 1); expect(b.wants('ammo_heavy')).toBe(true); expect(b.wants('rifle')).toBe(false); expect(b.wants('scope4')).toBe(true);
    b.add('vest2', 1, { left: 0.3 }); expect(b.wants('vest1')).toBe(false); expect(b.wants('vest2')).toBe(true); expect(b.wants('vest3')).toBe(true);
    b.add('vest2', 1, { left: 0.1 }); expect(b.wants('vest2')).toBe(false); expect(b.wants('vest3')).toBe(true);
  });

  it('loses and doubles nothing in 500 random actions, for 20 seeds', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = new Rng(seed), b = createBag(), sum: Sums = {};
      for (let i = 0; i < 500; i++) {
        const what = rng.next(), id = rng.pick(ALL), n = rng.chance(0.5) ? 1 : 1 + rng.int(60);
        if (what < 0.6) {
          const solo = BATTLE_ITEMS[id].kind === 'gun' || BATTLE_ITEMS[id].kind === 'gear' ? 1 : n, { taken, dropped } = b.add(id, solo);
          expect(taken).toBeLessThanOrEqual(solo);
          count(sum, { id, count: solo }, 1); for (const d of dropped) count(sum, d, -1);
        } else if (what < 0.75) for (const d of b.dropGun(rng.int(3) as 0 | 1 | 2)) count(sum, d, -1);
        else if (what < 0.95) { const gone = b.remove(id, n); plus(sum, id, -gone); } else b.slot = rng.int(4) as 0 | 1 | 2 | 3;
        expect(clean(contents(b)), `seed ${seed} action ${i}`).toEqual(clean(sum));
        expect(b.load).toBeLessThanOrEqual(b.room + 1e-6);
        expect(b.load).toBeCloseTo(b.items.reduce((s, it) => s + it.count * BATTLE_ITEMS[it.id].weight, 0), 4);
        if (b.throwId) expect(b.count(b.throwId)).toBeGreaterThan(0);
      }
      for (const d of b.empty()) count(sum, d, -1);
      expect(clean(sum)).toEqual({}); expect(contents(b)).toEqual({}); expect(b).toMatchObject({ load: 0, pack: 0, slot: 3, throwId: null });
    }
  });
});

describe('bag and ground', () => {
  it('takes real things from the ground and puts them down again by command', () => {
    const { m, step, log } = battle({ seed: 4 }), me = m.me;
    const things = m.loot.near(m.area.x, 0, m.area.z, 600).filter((l) => l.y < 0.3).slice(0, 60).map((l) => ({ ...l }));
    let taken = 0, full = 0;
    for (const l of things) {
      m.body.place(me, l.x, l.y, l.z, 0);
      log.noises.length = log.hints.length = 0;
      me.cmd.take = l.id; step(2);
      const got = log.noises.some((n) => n.kind === 'pickup'), refused = log.hints.includes('bag_full');
      if (got) taken++; else if (refused) full++;
      if (refused) expect(me.bag.fits(l.item, 1), l.item).toBe(0);
      expect(got || refused, `${l.item} ${l.id}`).toBe(true);
    }
    console.info(`${taken} taken, ${full} refused, load ${me.bag.load.toFixed(0)} of ${me.bag.room}`);
    expect(taken).toBeGreaterThan(20);
    const slot = me.bag.guns.findIndex((g) => g) as 0 | 1 | 2, id = me.bag.guns[slot]!.id, p = me.view.pose;
    me.cmd.drop = { gun: slot }; step();
    expect(me.bag.guns[slot]).toBeNull(); expect(m.loot.near(p.x, p.y, p.z, 2.4).some((l) => l.item === id)).toBe(true);
    const stack = me.bag.items[0]!, n = stack.count, drop = stack.id, had = me.bag.count(drop);
    me.cmd.drop = { id: drop, count: n }; step(); expect(me.bag.count(drop)).toBe(had - n);
  });
});
