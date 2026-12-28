import type { ShopItem, VehicleId } from '../core/contracts';
import { CLOCK, ECONOMY, FUEL, PALETTE, PLAYER, VEHICLES } from '../data/balance';
import { SHOPS, type ShopDef, type ShopItemDef } from '../data/shops';
import { TEXT } from './content/text';
import type { Vehicle } from './entities';
import { isRecord, num } from './guards';
import { OwnedVehicles } from './ownedVehicles';
import type { World } from './world';

/** Money, shops, property and the player's own vehicles. */
export class Economy {
  money: number = PLAYER.startMoney;
  readonly owned: OwnedVehicles;
  readonly properties = new Set<string>();
  private readonly outfits = new Set<string>();
  private open: ShopDef | null = null;

  constructor(private readonly w: World) { this.owned = new OwnedVehicles(w); }

  earn(amount: number): void {
    const n = Math.round(amount);
    if (n <= 0) return;
    this.money += n;
    this.w.progress.add('earned', n);
    this.w.events.emit('moneyChanged', { balance: this.money, delta: n });
  }

  /** Takes exactly this much. The caller checks that it is there. */
  take(amount: number): void {
    const n = Math.round(amount);
    if (n > this.money) throw new Error(`Cannot take Rs ${n} from Rs ${this.money}`);
    if (n <= 0) return;
    this.money -= n;
    this.w.progress.add('spent', n);
    this.w.events.emit('moneyChanged', { balance: this.money, delta: -n });
  }

  takeUpTo(amount: number): number {
    const n = Math.min(this.money, Math.round(amount));
    this.take(n);
    return n;
  }

  newDay(): void {
    if (!this.properties.has('shop')) return;
    this.earn(ECONOMY.shopIncome);
    this.w.toast(TEXT.shopIncome, 'money');
  }

  isOpen(shop: ShopDef): boolean {
    const m = this.w.clock.view.minutes;
    if (shop.hours === 'always') return true;
    return m >= CLOCK.open && m < (shop.hours === 'bazaar' ? CLOCK.nightBazaarClose : CLOCK.close);
  }

  openShop(id: string): void {
    const shop = SHOPS.find((s) => s.id === id);
    if (!shop) throw new Error(`Unknown shop "${id}"`);
    if (!this.isOpen(shop)) { this.w.toast(TEXT.shopClosed, 'info'); return; }
    this.open = shop;
    this.present(shop);
  }

  closeShop(): void { this.open = null; }

  buy(shopId: string, itemId: string): void {
    const shop = SHOPS.find((s) => s.id === shopId), item = shop?.items.find((i) => i.id === itemId);
    if (!shop || !item || this.open !== shop) { this.w.toast(TEXT.cannotBuy, 'bad'); return; }
    const price = this.priceOf(item, shop);
    if (price > this.money) { this.w.toast(TEXT.noMoney, 'bad'); return; }
    if (this.isOwned(item) && item.effect.type !== 'outfit') { this.w.toast(TEXT.alreadyOwned, 'info'); return; }
    if (!this.apply(item, shop)) return;
    if (price > 0) this.take(price);
    this.present(shop);
  }

  save(): unknown {
    return { money: this.money, properties: [...this.properties], outfits: [...this.outfits], cloth: this.w.player.view.cloth, garage: this.owned.save() };
  }

  load(data: unknown): void {
    this.open = null;
    this.properties.clear(); this.outfits.clear();
    if (!isRecord(data)) throw new Error('The save has no economy section');
    this.money = Math.max(0, Math.round(num(data['money'], PLAYER.startMoney)));
    for (const p of Array.isArray(data['properties']) ? data['properties'] : []) if (typeof p === 'string') this.properties.add(p);
    for (const o of Array.isArray(data['outfits']) ? data['outfits'] : []) if (typeof o === 'string') this.outfits.add(o);
    this.w.player.view.cloth = num(data['cloth'], this.w.player.view.cloth);
    this.owned.load(data['garage']);
  }

  /** The vehicle a workshop or pump would serve: the one being driven, or one standing right here. */
  private customerVehicle(shop: ShopDef): Vehicle | null {
    const own = this.w.player.vehicle;
    if (own) return own;
    const p = this.w.player.pos, v = this.w.vehicles.nearest(p.x, p.z, p.y, shop.drive ? 14 : 5);
    return v && (v.taken || v.owned !== null) ? v : null;
  }

  private present(shop: ShopDef): void {
    const items: ShopItem[] = shop.items.map((i) => {
      const price = this.priceOf(i, shop);
      return { id: i.id, name: i.name, price, owned: this.isOwned(i), affordable: price <= this.money };
    });
    this.w.events.emit('shop', { id: shop.id, title: shop.title, items });
  }

  private priceOf(item: ShopItemDef, shop: ShopDef): number {
    const v = this.customerVehicle(shop);
    if (item.effect.type === 'fuel') return v ? Math.ceil((1 - v.fuel) * FUEL.fullPrice) : item.price;
    if (item.effect.type === 'repair') return v ? Math.ceil((1 - v.health) * VEHICLES[v.type].repairFull) : item.price;
    if (item.effect.type === 'outfit' && this.outfits.has(item.id)) return 0;
    return item.price;
  }

  private isOwned(item: ShopItemDef): boolean {
    const e = item.effect;
    if (e.type === 'property') return this.properties.has(e.property);
    if (e.type === 'outfit') return this.outfits.has(item.id);
    return false;
  }

  /** False when it cannot be used now; nothing is charged then. */
  private apply(item: ShopItemDef, shop: ShopDef): boolean {
    const e = item.effect, player = this.w.player;
    switch (e.type) {
      case 'food': player.eat(e.food); player.heal(e.health); this.w.progress.add('tea', item.id === 'tea' ? 1 : 0); return true;
      case 'outfit': this.outfits.add(item.id); player.view.cloth = e.cloth; return true;
      case 'vehicle': return this.deliver(e.vehicle, shop.place);
      case 'property': this.properties.add(e.property); this.w.progress.add('properties'); if (e.property === 'shop') this.w.progress.unlock('shop_owner'); return true;
      case 'fuel': case 'repair': case 'paint': case 'livery': return this.service(e, shop);
    }
  }

  private service(e: { type: 'fuel' } | { type: 'repair' } | { type: 'paint' } | { type: 'livery'; variant: number }, shop: ShopDef): boolean {
    const v = this.customerVehicle(shop);
    if (!v) { this.w.toast(TEXT.bringVehicle, 'info'); return false; }
    if (e.type === 'fuel') v.fuel = 1;
    else if (e.type === 'repair') v.health = 1;
    else if (e.type === 'paint') v.paint = (v.paint + 1) % PALETTE.paints;
    else v.variant = e.variant;
    return true;
  }

  private deliver(type: VehicleId, place: string): boolean {
    this.owned.add(type, this.w.rng.int(PALETTE.paints), this.w.city.placeRoadside(place));
    this.w.toast(TEXT.vehicleReady, 'good');
    return true;
  }
}
