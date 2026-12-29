import type { AnimId, CharacterId } from '../core/contracts';
import { TEA } from '../data/streetLife';
import type { Npc } from './entities';
import { approachAngle, dist2 } from './geometry';
import { setAnim } from './player';
import type { World } from './world';

const GUESTS: readonly CharacterId[] = ['man_ajrak', 'man_cap', 'labourer', 'man_a', 'elder', 'farmer'];
const CHAT: readonly AnimId[] = ['talk', 'listen', 'explain'];

/** A waiter carries tea from the hotel to the people who sit, stand and sell around it. */
export class TeaRound {
  private waiter: Npc | null = null;
  private id = 0;
  private base = { x: 0, z: 0, yaw: 0 };
  /** Who gets the next glass, or null on the way back. */
  private guest: Npc | null = null; private guestId = 0;
  private readonly served = new Set<number>();
  /** Guests that came with the hotel. */
  private readonly guests: Npc[] = []; private readonly guestIds: number[] = [];
  private glasses = 0; private wait = 0;

  constructor(private readonly w: World) {}

  step(dt: number): void {
    const n = this.waiter;
    if (!n) { if (this.w.tick % 45 === 0 && this.w.clock.bazaarOpen) this.open(); return; }
    const p = this.w.player.pos;
    if (n.id !== this.id) { this.waiter = null; return; }
    if (!this.w.clock.bazaarOpen || dist2(this.base.x, this.base.z, p.x, p.z) > TEA.end ** 2) { this.stop(); return; }
    if (n.state === 'busy') this.work(n, dt);
  }

  stop(): void {
    const n = this.waiter;
    this.waiter = null; this.guest = null;
    this.guests.forEach((g, i) => { if (g.id === this.guestIds[i] && g.state === 'busy') g.state = g.home = 'walk'; });
    this.guests.length = this.guestIds.length = 0;
    if (n && n.id === this.id) { n.carrying = null; n.home = 'walk'; if (n.state === 'busy') n.state = 'walk'; }
  }

  /** The player appears in a new place: a waiter may already be there. */
  arrive(): void { this.stop(); if (this.w.clock.bazaarOpen) this.open(true); }

  private open(arriving = false): void {
    const w = this.w, p = w.player.pos;
    for (const id of TEA.hotels) {
      const at = w.places.stand(id), d = dist2(at.x, at.z, p.x, p.z);
      if (d > TEA.near ** 2 || (!arriving && w.inSight(at.x, at.y, at.z))) continue;
      w.people.makeRoom();
      const n = w.people.spawn('vendor', at.x, at.y, at.z, w.city.placeYaw(id), 'busy');
      n.carrying = 'tray';
      this.waiter = n; this.id = n.id; this.base = { x: at.x, z: at.z, yaw: w.city.placeYaw(id) };
      this.guest = null; this.glasses = TEA.glasses; this.wait = 1; this.served.clear();
      this.gather();
      return;
    }
  }

  /** Men who drink their tea standing in front of the hotel. */
  private gather(): void {
    const w = this.w, b = this.base;
    for (let k = 0; k < 10; k++) {
      const a = b.yaw + (k % 2 ? 1 : -1) * (0.5 + 0.18 * k), d = 4.2 + (k % 3), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d;
      if (!w.places.isClear(x, z) || !w.lineOfSight(b.x, 1, b.z, x, 1, z)) continue;
      for (let i = 0; i < TEA.guests; i++) {
        const t = (i / TEA.guests) * Math.PI * 2 + k, gx = x + Math.sin(t) * 0.75, gz = z + Math.cos(t) * 0.75;
        w.people.makeRoom();
        const g = w.people.spawn(w.rng.pick(GUESTS), gx, w.city.groundHeight(gx, gz), gz, t + Math.PI, 'busy');
        setAnim(g, CHAT[i % CHAT.length]!, 0.9 + 0.1 * i);
        this.guests.push(g); this.guestIds.push(g.id);
      }
      return;
    }
  }

  private work(n: Npc, dt: number): void {
    if (this.wait > 0) { this.stand(n, dt); return; }
    const g = this.guest;
    if (g && g.id !== this.guestId) this.guest = null;
    const to = this.guest ? this.guest.pose : this.base, reach = this.guest ? 0.95 : 0.35;
    if (dist2(n.pose.x, n.pose.z, to.x, to.z) > reach * reach && n.stuck < 1.3) { this.w.people.moveNpc(n, to.x, to.z, 1.3, dt); return; }
    const arrived = n.stuck < 1.3;
    n.stuck = 0; n.speed = 0;
    if (this.guest) {
      this.served.add(this.guestId);
      if (arrived) { this.glasses--; this.wait = TEA.serve; } else this.next(n);
    } else { this.wait = TEA.rest; this.glasses = TEA.glasses; if (!arrived) { this.stop(); return; } this.served.clear(); }
  }

  /** Holds the tray out to the guest, or waits for the kettle. */
  private stand(n: Npc, dt: number): void {
    this.wait -= dt; n.speed = 0;
    setAnim(n, 'carry', 1);
    const g = this.guest;
    n.pose.yaw = approachAngle(n.pose.yaw, g && g.id === this.guestId ? Math.atan2(g.pose.x - n.pose.x, g.pose.z - n.pose.z) : this.base.yaw, 6 * dt);
    if (this.wait <= 0) this.next(n);
  }

  private next(n: Npc): void {
    this.guest = null;
    if (this.glasses <= 0) return;
    let best = Infinity;
    for (const o of this.w.people.list) {
      if (!this.guests.includes(o) && ((o.state !== 'sit' && o.state !== 'stand' && o.state !== 'talk') || (o.anchor < 0 && o.state === 'stand'))) continue;
      if (this.served.has(o.id)) continue;
      if (dist2(o.pose.x, o.pose.z, this.base.x, this.base.z) > TEA.reach ** 2) continue;
      const d = dist2(o.pose.x, o.pose.z, n.pose.x, n.pose.z);
      if (d < best && this.w.lineOfSight(n.pose.x, n.pose.y + 0.9, n.pose.z, o.pose.x, o.pose.y + 0.9, o.pose.z)) { best = d; this.guest = o; this.guestId = o.id; }
    }
  }
}
