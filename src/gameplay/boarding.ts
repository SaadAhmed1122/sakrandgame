import type { CharacterId, Vec3 } from '../core/contracts';
import { BOARDING } from '../data/streetLife';
import type { Npc, Vehicle } from './entities';
import { dist2, offsetPoint } from './geometry';
import type { World } from './world';

const OUT: readonly CharacterId[] = ['man_a', 'man_b', 'man_cap', 'man_young', 'labourer', 'man_ajrak'];
const door: Vec3 = { x: 0, y: 0, z: 0 };

interface Stop { vehicle: Vehicle; id: number; left: number; total: number; guest: Npc | null; guestId: number; gotOut: boolean }

/** Buses, chingchis and rickshaws stop where people wait: somebody gets out, somebody gets in. */
export class Boarding {
  private readonly places: Vec3[];
  private readonly stops: Stop[] = [];
  /** When each vehicle may stop again. */
  private readonly next = new Map<number, number>();

  constructor(private readonly w: World) { this.places = BOARDING.stops.map((id) => w.city.placeRoadside(id)); }

  get count(): number { return this.stops.length; }

  step(dt: number): void {
    for (let i = this.stops.length - 1; i >= 0; i--) if (!this.serve(this.stops[i]!, dt)) this.stops.splice(i, 1);
    if (this.w.tick % 12 === 0) this.look();
  }

  reset(): void { this.stops.length = 0; this.next.clear(); }

  private look(): void {
    const w = this.w, p = w.player.pos;
    if (w.time > 0 && w.tick % 3600 === 0) for (const [id, t] of this.next) if (t < w.time) this.next.delete(id);
    for (const v of w.vehicles.list) {
      if (v.role !== 'traffic' || v.body || v.lane.turning || v.lane.pause > 0 || v.speed < 1 || !BOARDING.types.includes(v.type) || (this.next.get(v.id) ?? 0) > w.time) continue;
      if (dist2(v.pose.x, v.pose.z, p.x, p.z) > BOARDING.seen ** 2 || !this.places.some((s) => dist2(s.x, s.z, v.pose.x, v.pose.z) < BOARDING.range ** 2)) continue;
      this.next.set(v.id, w.time + BOARDING.again);
      const guest = v.passengers < v.spec.seats ? this.waiting(v) : null;
      if (!guest && !w.rng.chance(BOARDING.idleStop)) continue;
      v.lane.pause = BOARDING.wait;
      if (guest) { this.release(guest); guest.state = guest.home = 'busy'; }
      this.stops.push({ vehicle: v, id: v.id, left: BOARDING.wait, total: 0, guest, guestId: guest?.id ?? 0, gotOut: false });
    }
  }

  /** Someone near the door who stands about, walks alone or has a bag packed for the journey. */
  private waiting(v: Vehicle): Npc | null {
    offsetPoint(v.pose, v.spec.door, -v.spec.width / 2 - 0.5, door);
    let best: Npc | null = null, near = BOARDING.call ** 2;
    for (const n of this.w.people.list) {
      if ((n.state !== 'walk' && n.state !== 'stand') || n.partner || this.w.gossip.has(n)) continue;
      const kind = this.w.people.anchors.list[n.anchor]?.kind;
      if (kind === 'vendor' || kind === 'keeper') continue;
      const d = dist2(n.pose.x, n.pose.z, door.x, door.z);
      if (d < near) { near = d; best = n; }
    }
    return best;
  }

  private release(n: Npc): void {
    const a = this.w.people.anchors.list[n.anchor];
    if (a) a.used = false;
    n.anchor = -1; n.stuck = 0;
  }

  /** One tick at a stop. False when the vehicle drives on. */
  private serve(s: Stop, dt: number): boolean {
    const w = this.w, v = s.vehicle, g = s.guest && s.guest.id === s.guestId && s.guest.state === 'busy' ? s.guest : null;
    s.left -= dt; s.total += dt;
    if (v.id !== s.id || v.body || v.role !== 'traffic' || s.total > BOARDING.longest) { if (g) this.walkOn(g); return false; }
    if (v.speed > 0.3) return s.left > 0;
    offsetPoint(v.pose, v.spec.door, -v.spec.width / 2 - 0.45, door);
    if (!s.gotOut) { s.gotOut = true; this.getOut(v); }
    if (!g) return s.left > 0;
    v.lane.pause = Math.max(v.lane.pause, 1);
    if (dist2(g.pose.x, g.pose.z, door.x, door.z) > 0.36 && g.stuck < 1.2) { w.people.moveNpc(g, door.x, door.z, 1.9, dt); return true; }
    if (g.stuck >= 1.2) this.walkOn(g); else { w.people.remove(g); v.passengers = Math.min(v.spec.seats, v.passengers + 1); }
    s.guest = null; s.left = 1.2;
    return true;
  }

  private walkOn(n: Npc): void { n.home = 'walk'; n.state = 'walk'; n.tx = n.pose.x; n.tz = n.pose.z; }

  private getOut(v: Vehicle): void {
    const w = this.w;
    if (v.passengers < 1 || w.people.list.length >= w.people.cap || !w.places.isClear(door.x, door.z)) return;
    v.passengers--;
    const n = w.people.spawn(w.rng.pick(OUT), door.x, w.city.groundHeight(door.x, door.z, v.pose.y), door.z, v.pose.yaw + Math.PI / 2, 'walk');
    if (w.rng.chance(0.5)) n.carrying = 'bag';
  }
}
