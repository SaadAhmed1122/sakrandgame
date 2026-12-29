import { ATTACH_IDS, HEAL_IDS, THROW_IDS, type AttachId, type GearId, type GunId, type GunState, type HealId, type ItemId, type SlotIndex, type Stack, type ThrowId } from '../../../core/battle';
import { BATTLE_ITEMS } from '../../../data/battleItems';
import { ARMOUR, BAG, WEAPONS } from '../../../data/weapons';
import type { Bag, Drop, LootState } from '../types';

type Worn = { level: 1 | 2 | 3; left: number };
type Level = 1 | 2 | 3;
/** How much one wants a gun; a second one of the same kind is worth nothing. */
const WORTH: Readonly<Record<GunId, number>> = { pistol: 1, shotgun: 2, smg: 2.6, carbine: 3.4, rifle: 3.5, sniper: 3.6 };
/** Rounding of weights such as 0.4 must not cost a round. */
const TINY = 1e-6;
/** A worn piece is changed for a new one of the same level only below this. */
const WORN_OUT = 0.4;

export const capacity = (g: GunState): number => (g.magazine ? WEAPONS[g.id].bigMag : WEAPONS[g.id].mag);
export const createBag = (): Bag => new FighterBag();

const isGun = (id: ItemId): id is GunId => BATTLE_ITEMS[id].kind === 'gun';
const isAttach = (id: ItemId): id is AttachId => BATTLE_ITEMS[id].kind === 'attach';
const isGear = (id: ItemId): id is GearId => BATTLE_ITEMS[id].kind === 'gear';
const isLoose = (id: ItemId): boolean => !isGun(id) && !isGear(id);
const levelOf = (id: GearId): Level => Number(id.slice(-1)) as Level;
const partOf = (id: GearId): 'helmet' | 'vest' | 'pack' => id.slice(0, -1) as 'helmet' | 'vest' | 'pack';

/** Guns in three places, armour on the body, everything else in a bag with limited room. Attachments on a gun need no room. */
class FighterBag implements Bag {
  guns: [GunState | null, GunState | null, GunState | null] = [null, null, null];
  slot: SlotIndex = 3; throwId: ThrowId | null = null;
  helmet: Worn | null = null; vest: Worn | null = null; pack: 0 | 1 | 2 | 3 = 0;
  load = 0;
  readonly items: Stack[] = [];
  private readonly held = new Map<ItemId, number>();
  /** After somebody put on a worse piece without knowing, only a higher level is wanted. Otherwise bots would change to and fro. */
  private readonly atLeast = { helmet: 0, vest: 0 };

  get room(): number { return BAG.room[this.pack]; }

  /** Attachments on guns are not counted, armour and guns are. */
  count(id: ItemId): number {
    if (isGun(id)) return this.guns.reduce((n, g) => n + (g?.id === id ? 1 : 0), 0);
    if (isGear(id)) { const part = partOf(id), l = levelOf(id); return (part === 'pack' ? this.pack : this[part]?.level) === l ? 1 : 0; }
    return this.held.get(id) ?? 0;
  }

  fits(id: ItemId, count: number): number {
    if (count <= 0) return 0;
    if (!isLoose(id)) return 1;
    const onGun = isAttach(id) && this.gunFor(id) ? 1 : 0;
    return Math.min(count, onGun + this.spare(id));
  }

  add(id: ItemId, count: number, state?: LootState): { taken: number; dropped: Drop[] } {
    const dropped: Drop[] = [];
    if (count <= 0) return { taken: 0, dropped };
    let taken = 1;
    if (isGun(id)) this.addGun(id, state, dropped);
    else if (isGear(id)) this.wear(id, state, dropped);
    else {
      const first = isAttach(id) && this.mount(id, dropped) ? 1 : 0, more = Math.min(count - first, this.spare(id));
      this.put(id, more);
      taken = first + more;
    }
    this.refresh();
    if (count > taken) dropped.push({ id, count: count - taken, ...(state ? { state } : {}) });
    return { taken, dropped };
  }

  /** Guns are put down with dropGun, because they come with rounds and attachments. A pack stays on while its room is needed. */
  remove(id: ItemId, count: number): number {
    if (count <= 0 || isGun(id) || this.count(id) === 0) return 0;
    if (isGear(id)) {
      const part = partOf(id);
      if (part !== 'pack') this[part] = null;
      else if (this.load > BAG.room[0] + TINY) return 0;
      else this.pack = 0;
      return 1;
    }
    const n = Math.min(Math.floor(count), this.count(id));
    this.put(id, -n);
    this.refresh();
    return n;
  }

  dropGun(slot: 0 | 1 | 2): Drop[] {
    const g = this.guns[slot], out: Drop[] = [];
    if (!g) return out;
    this.guns[slot] = null;
    this.strip(g, out);
    if (this.slot === slot) this.slot = this.guns[0] ? 0 : this.guns[1] ? 1 : this.guns[2] ? 2 : 3;
    return out;
  }

  empty(): Drop[] {
    const out: Drop[] = [];
    for (const s of [0, 1, 2] as const) out.push(...this.dropGun(s));
    for (const part of ['helmet', 'vest'] as const) { const w = this[part]; if (w) out.push({ id: `${part}${w.level}`, count: 1, state: { left: w.left } }); this[part] = null; }
    if (this.pack) out.push({ id: `pack${this.pack}`, count: 1 });
    for (const [id, count] of this.held) if (count > 0) out.push({ id, count });
    this.held.clear();
    this.pack = 0; this.slot = 3;
    this.refresh();
    return out;
  }

  wants(id: ItemId): boolean {
    if (isGun(id)) return this.wantsGun(id);
    if (isGear(id)) return this.wantsGear(id);
    if (isAttach(id)) return this.gunFor(id) !== null;
    if (this.spare(id) < 1) return false;
    const has = this.count(id);
    if ((HEAL_IDS as readonly string[]).includes(id)) return has < BAG.heals[id as HealId];
    if ((THROW_IDS as readonly string[]).includes(id)) return has < BAG.throws;
    return this.guns.some((g) => g && WEAPONS[g.id].ammo === id) && has < BAG.enough[id as keyof typeof BAG.enough];
  }

  private wantsGun(id: GunId): boolean {
    if (this.count(id)) return false;
    if (id === 'pistol') return !this.guns[2];
    const [a, b] = this.guns;
    return !a || !b || WORTH[id] > Math.min(WORTH[a.id], WORTH[b.id]) + 0.5;
  }

  private wantsGear(id: GearId): boolean {
    const part = partOf(id), level = levelOf(id);
    if (part === 'pack') return level > this.pack;
    const now = this[part];
    if (!now) return true;
    return level > now.level || (level === now.level && level > this.atLeast[part] && now.left < WORN_OUT);
  }

  private spare(id: ItemId): number { return Math.max(0, Math.floor((this.room - this.load) / BATTLE_ITEMS[id].weight + TINY)); }

  private put(id: ItemId, n: number): void {
    if (n === 0) return;
    const now = (this.held.get(id) ?? 0) + n;
    if (now > 0) this.held.set(id, now); else this.held.delete(id);
    this.load = Math.max(0, this.load + n * BATTLE_ITEMS[id].weight);
  }

  /** Long guns fill the empty place, or replace the one in hand. */
  private addGun(id: GunId, state: LootState | undefined, dropped: Drop[]): void {
    const slot = id === 'pistol' ? 2 : !this.guns[0] ? 0 : !this.guns[1] ? 1 : this.slot === 1 ? 1 : 0, old = this.guns[slot];
    const g: GunState = { id, mag: Math.min(state?.mag ?? WEAPONS[id].mag, WEAPONS[id].mag), mode: WEAPONS[id].modes[0]!, scope: null, muzzle: false, magazine: false };
    this.guns[slot] = g;
    if (old) {
      const parts: Drop[] = [];
      this.strip(old, parts);
      for (const p of parts) {
        // The new gun takes over what fits it; the rest goes into the bag while there is room.
        if (isGun(p.id)) { dropped.push(p); continue; }
        const first = isAttach(p.id) && this.mount(p.id, dropped) ? 1 : 0, more = Math.min(p.count - first, this.spare(p.id));
        this.put(p.id, more);
        if (p.count > first + more) dropped.push({ id: p.id, count: p.count - first - more });
      }
    }
    for (const a of ATTACH_IDS) if (this.count(a) && this.gunFor(a)) { this.put(a, -1); this.mount(a, dropped); }
    if (this.slot === 3 || (this.slot < 3 && !this.guns[this.slot as 0 | 1 | 2])) this.slot = slot;
  }

  private wear(id: GearId, state: LootState | undefined, dropped: Drop[]): void {
    const part = partOf(id), level = levelOf(id);
    if (part === 'pack') {
      if (this.pack) dropped.push({ id: `pack${this.pack}`, count: 1 });
      this.pack = level;
      this.squeeze(dropped);
      return;
    }
    const old = this[part], left = state?.left ?? 1, points = ARMOUR[part];
    if (old) {
      dropped.push({ id: `${part}${old.level}`, count: 1, state: { left: old.left } });
      if (points[level] * left < points[old.level] * old.left) this.atLeast[part] = Math.max(old.level, level);
    }
    this[part] = { level, left };
  }

  /** A smaller pack: the heaviest things come out until the rest fits. */
  private squeeze(dropped: Drop[]): void {
    while (this.load > this.room + TINY) {
      let worst: ItemId | null = null, most = 0;
      for (const [id, n] of this.held) { const w = n * BATTLE_ITEMS[id].weight; if (w > most) { most = w; worst = id; } }
      if (!worst) return;
      const n = Math.min(this.count(worst), Math.ceil((this.load - this.room) / BATTLE_ITEMS[worst].weight - TINY));
      this.put(worst, -n);
      dropped.push({ id: worst, count: n });
    }
  }

  /** The gun with a free place for it, the one in hand first. A 4x scope also replaces a 2x one. */
  private gunFor(id: AttachId): GunState | null {
    const now = this.slot < 3 ? this.guns[this.slot as 0 | 1 | 2] : null;
    if (now && hasPlace(now, id)) return now;
    for (const g of this.guns) if (g && hasPlace(g, id)) return g;
    if (id === 'scope4') for (const g of this.guns) if (g?.scope === 'scope2' && WEAPONS[g.id].fits.includes(id)) return g;
    return null;
  }

  private mount(id: AttachId, dropped: Drop[]): boolean {
    const g = this.gunFor(id);
    if (!g) return false;
    if (id === 'muzzle' || id === 'magazine') { g[id] = true; return true; }
    const old = g.scope;
    g.scope = id;
    if (old && !this.mount(old, dropped)) { if (this.spare(old) >= 1) this.put(old, 1); else dropped.push({ id: old, count: 1 }); }
    return true;
  }

  /** The bare gun, its attachments, and the rounds that only the large magazine could hold. */
  private strip(g: GunState, out: Drop[]): void {
    const { mag, ammo } = WEAPONS[g.id], extra = g.mag - mag;
    out.push({ id: g.id, count: 1, state: { mag: Math.min(g.mag, mag) } });
    if (extra > 0) out.push({ id: ammo, count: extra });
    if (g.scope) out.push({ id: g.scope, count: 1 });
    if (g.muzzle) out.push({ id: 'muzzle', count: 1 });
    if (g.magazine) out.push({ id: 'magazine', count: 1 });
  }

  /** Rebuilds the list for the screen, in the order of the item table, and keeps a throwable chosen. */
  private refresh(): void {
    let n = 0;
    for (const id in BATTLE_ITEMS) {
      const { stack } = BATTLE_ITEMS[id as ItemId];
      for (let left = this.held.get(id as ItemId) ?? 0; left > 0; left -= stack) {
        const s = this.items[n] ?? (this.items[n] = { id: id as ItemId, count: 0 });
        s.id = id as ItemId; s.count = Math.min(stack, left); n++;
      }
    }
    this.items.length = n;
    if (n === 0) this.load = 0;
    if (!this.throwId || !this.count(this.throwId)) this.throwId = THROW_IDS.find((t) => this.count(t) > 0) ?? null;
  }
}

function hasPlace(g: GunState, id: AttachId): boolean {
  if (!WEAPONS[g.id].fits.includes(id)) return false;
  return id === 'muzzle' || id === 'magazine' ? !g[id] : g.scope === null;
}
