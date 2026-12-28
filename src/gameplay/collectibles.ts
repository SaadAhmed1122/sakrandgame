import type { MarkerView } from '../core/contracts';
import { ECONOMY } from '../data/balance';
import { AJRAK_PLACES, PHOTO_SPOTS } from './content/collectibles';
import { STUNTS } from './content/stunts';
import { TEXT } from './content/text';
import { dist2 } from './geometry';
import { isRecord, list } from './guards';
import { framed } from './objectives/actions';
import type { World } from './world';

const PICK = 1.8, SHOW = 45, PHOTO_RANGE = 80, STUNT_RANGE = 40, STUNT_AIR = 0.45;

/** Hidden ajrak bundles, photo spots and stunt jumps. */
export class Collectibles {
  /** Only what is close enough to notice. */
  readonly markers: MarkerView[] = [];
  readonly ajraks: readonly MarkerView[];
  private readonly found = new Set<string>();
  private air = 0;

  constructor(private readonly w: World) {
    this.ajraks = AJRAK_PLACES.map((place) => {
      const at = w.places.scatter(place, 3, 34)[2]!;
      return { id: `ajrak_${place}`, kind: 'pickup', x: at.x, y: at.y, z: at.z, radius: PICK, prop: 'PROP_AjrakBundle', label: '' };
    });
  }

  step(dt: number): void {
    this.stepJump(dt);
    if (this.w.tick % 6 !== 0) return;
    const p = this.w.player;
    this.markers.length = 0;
    for (const a of this.ajraks) {
      if (this.found.has(a.id)) continue;
      const d = dist2(a.x, a.z, p.pos.x, p.pos.z);
      if (d > SHOW * SHOW) continue;
      if (d < PICK * PICK && p.view.onFoot) this.collect(a.id, 'ajrak', 'ajraks', AJRAK_PLACES.length, ECONOMY.ajrak);
      else this.markers.push(a);
    }
  }

  /** Returns the place in the picture, if it is one of the photo spots. */
  onPhoto(): string | null {
    const p = this.w.player.pos, yaw = this.w.input.camYaw;
    const place = PHOTO_SPOTS.find((id) => framed(p, yaw, this.w.city.placePosition(id), PHOTO_RANGE)) ?? null;
    if (place && !this.found.has(`photo_${place}`)) this.collect(`photo_${place}`, 'photo_spot', 'photo_spots', PHOTO_SPOTS.length, ECONOMY.photoSpot);
    return place;
  }

  save(): unknown { return [...this.found]; }

  load(data: unknown): void {
    this.found.clear(); this.markers.length = 0;
    const known = new Set([...this.ajraks.map((a) => a.id), ...PHOTO_SPOTS.map((p) => `photo_${p}`), ...STUNTS.map((s) => s.id)]);
    for (const id of list(isRecord(data) ? data['found'] : data)) if (typeof id === 'string' && known.has(id)) this.found.add(id);
  }

  private collect(id: string, kind: string, stat: 'ajraks' | 'photo_spots' | 'stunts', total: number, reward: number): void {
    this.found.add(id);
    this.w.progress.add(stat);
    this.w.economy.earn(reward);
    this.w.events.emit('collectible', { kind, count: this.w.progress.get(stat), total });
  }

  /** A jump counts when the wheels leave the ground near a known bank and the vehicle lands in one piece. */
  private stepJump(dt: number): void {
    const v = this.w.player.vehicle;
    if (!v?.body) { this.air = 0; return; }
    if (!v.body.onGround) { this.air += dt; return; }
    const air = this.air;
    this.air = 0;
    if (air < STUNT_AIR || v.health <= 0) return;
    const spot = STUNTS.find((s) => dist2(s.x, s.z, v.pose.x, v.pose.z) < STUNT_RANGE * STUNT_RANGE);
    if (!spot || this.found.has(spot.id)) return;
    this.w.toast(TEXT.stunt, 'good');
    this.collect(spot.id, 'stunt', 'stunts', STUNTS.length, ECONOMY.stunt);
  }
}
