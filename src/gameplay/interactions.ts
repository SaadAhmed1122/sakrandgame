import type { Localized, MarkerKind, MarkerView, Vec3 } from '../core/contracts';
import { CLOCK } from '../data/balance';
import { SHOP_MISSIONS } from '../data/missions';
import { SHOPS } from '../data/shops';
import { ACTIVITIES } from './content/activities';
import { TEXT } from './content/text';
import { distance } from './geometry';
import type { World } from './world';

const ON_FOOT = 2.8, IN_VEHICLE = 11;
/** Metres along the kerb between the mission giver, a shop and a job at the same place. */
const SHOP_SHIFT = 6, JOB_SHIFT = -7;

interface Point { marker: MarkerView; at: Vec3; road: Vec3 | null; prompt: Localized; onFoot: boolean; blockedByTask: boolean; show(): boolean; use(): void }

/** Fixed things the player can use with the interact key: shops, jobs, missions and beds. */
export class Interactions {
  prompt: Localized | null = null;
  readonly markers: MarkerView[] = [];
  private readonly points: Point[] = [];
  private current: Point | null = null;
  private missionNear = false;

  constructor(private readonly w: World) {
    for (const s of SHOPS) {
      const property = s.items.every((i) => i.effect.type === 'property');
      this.add(`shop_${s.id}`, property ? 'property' : 'shop', s.place, SHOP_SHIFT, s.title, TEXT.shop, { drive: s.drive, use: () => w.economy.openShop(s.id) });
    }
    for (const a of ACTIVITIES) {
      const drive = a.kind !== 'fishing' && a.kind !== 'cricket' && a.kind !== 'cane';
      this.add(`job_${a.id}`, 'activity', a.place, a.kind === 'race' ? JOB_SHIFT * 2 : JOB_SHIFT, a.title, TEXT.start, { drive, job: true, use: () => w.activities.start(a.id) });
    }
    for (const m of SHOP_MISSIONS) this.add(`help_${m.id}`, 'mission', m.place, 0, m.title, TEXT.start, { job: true, show: () => !w.missions.helped.has(m.id), use: () => { w.missions.start(m.id); } });
    this.add('home', 'property', 'safehouse', JOB_SHIFT, TEXT.saveHome, TEXT.saveHome, { job: true, use: () => this.rest() });
    this.add('house', 'property', 'district:hussainabad', JOB_SHIFT, TEXT.saveHome, TEXT.saveHome, { job: true, show: () => w.economy.properties.has('house'), use: () => this.rest() });
  }

  /** Refreshes the prompt and the markers. */
  step(): void {
    const w = this.w, busy = w.tasks.active;
    w.street.step();
    this.markers.length = 0;
    this.current = null; this.prompt = null;
    let best = Infinity;
    for (const p of this.points) {
      if ((busy && p.blockedByTask) || !p.show()) continue;
      this.markers.push(p.marker);
      const d = this.reach(p);
      if (d < best) { best = d; this.current = p; }
    }
    const mission = w.missions.marker();
    if (mission) this.markers.push(mission);
    if (w.dialogue.active || w.wanted.stopped) { this.current = null; return; }
    this.missionNear = mission !== null && !busy && w.player.view.onFoot && this.gap(mission) < ON_FOOT;
    if (this.missionNear) this.prompt = TEXT.start;
    else if (this.current) this.prompt = this.current.prompt;
  }

  /** The interact key. True when something used it. */
  use(): boolean {
    if (!this.prompt) return this.w.street.start();
    const next = this.w.missions.next;
    if (this.missionNear && next) return this.w.missions.start(next.id);
    this.current?.use();
    return this.current !== null;
  }

  private rest(): void {
    const w = this.w;
    if (w.wanted.stars > 0) { w.toast(TEXT.busy, 'info'); return; }
    const m = w.clock.view.minutes;
    w.clock.advance(m < CLOCK.open ? CLOCK.open - m : 1440 - m + CLOCK.open);
    w.player.heal(1);
    w.player.view.stamina = 1;
    w.toast(TEXT.rested, 'good');
    w.intents.emit('saveGame', { slot: 0 });
  }

  private gap(at: Vec3): number { const p = this.w.player.pos; return distance(p.x, p.z, at.x, at.z); }

  /** Distance when the point can be used now, Infinity otherwise. */
  private reach(p: Point): number {
    const player = this.w.player;
    if (player.view.onFoot) { const d = this.gap(p.at); return d < ON_FOOT ? d : Infinity; }
    if (p.onFoot || !p.road || player.speed > 2) return Infinity;
    const d = this.gap(p.road);
    return d < IN_VEHICLE ? d : Infinity;
  }

  private add(id: string, kind: MarkerKind, place: string, shift: number, label: Localized, prompt: Localized, o: { drive?: boolean; job?: boolean; show?(): boolean; use(): void }): void {
    const road = this.w.city.placeRoadside(place);
    const at = this.w.places.kerbNear({ x: road.x + Math.sin(road.yaw) * shift, y: 0, z: road.z + Math.cos(road.yaw) * shift });
    this.points.push({
      marker: { id, kind, x: at.x, y: at.y, z: at.z, radius: 1.2, prop: null, label: label.en },
      at, road: o.drive ? road : null, prompt, onFoot: !o.drive, blockedByTask: o.job ?? false, show: o.show ?? (() => true), use: o.use,
    });
  }
}
