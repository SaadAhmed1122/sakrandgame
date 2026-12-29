import * as THREE from 'three';
import type { BattleEvents, NoiseEvent } from '../../core/battle';
import type { Quality, SimView } from '../../core/contracts';
import { events } from '../../core/bus';
import { QUALITY } from '../../data/quality';
import { makeSpawn, PUFF, SPARK, type Particles } from '../particles';
import { Clouds } from './clouds';
import { BLAST, FLASH, RING, Streaks } from './streaks';
import { ZoneWall } from './wall';

type Rgb = readonly [number, number, number];
const DUST: Readonly<Record<NonNullable<NoiseEvent['surface']>, Rgb>> = { asphalt: [0.55, 0.53, 0.5], brick: [0.78, 0.56, 0.42], roof: [0.8, 0.72, 0.6], dirt: [0.74, 0.61, 0.44], field: [0.6, 0.52, 0.33], water: [0.86, 0.92, 0.95], metal: [0.6, 0.6, 0.62] };
/** Bone, gold and indigo. No red: nothing here may look like blood. */
const BITS: readonly Rgb[] = [[1.1, 1.03, 0.9], [1.2, 0.86, 0.36], [0.36, 0.5, 0.95]];
const IMPACTS_SEEN = 110, MOST_IDS = 64;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** What a battle adds to the picture. Three draw calls besides the common particles, all of them hidden while nothing happens. */
export class BattleFx {
  readonly group = new THREE.Group();
  private readonly streaks: Streaks; private readonly clouds: Clouds; private readonly wall: ZoneWall;
  private readonly p = makeSpawn(); private readonly k: number;
  private readonly wasOut = new Uint8Array(MOST_IDS);
  private readonly eye = new THREE.Vector3(); private lastFlash = 0; private lastBy = -1; private time = 0;
  private readonly off: (() => void)[];

  /** `jolt`: shakes the camera by 0..1. */
  constructor(private readonly pool: Particles, quality: Quality, private readonly calm: () => boolean, private readonly jolt: (amount: number) => void) {
    this.k = QUALITY[quality].effects.emit;
    this.streaks = new Streaks(quality === 'low' ? 72 : 144);
    this.clouds = new Clouds(quality === 'low' ? 9 : quality === 'medium' ? 14 : 20, quality !== 'low', pool.uniforms);
    this.wall = new ZoneWall(pool.uniforms);
    this.group.add(this.wall.mesh, this.clouds.mesh, this.streaks.mesh);
    this.group.name = 'fx-battle';
    this.off = [events.on('tracer', (e) => this.tracer(e)), events.on('burst', (e) => this.burst(e)), events.on('noise', (e) => { if (e.kind === 'impact') this.impact(e); else if (e.kind === 'land') this.puffs(4, e.x, e.y, e.z, 1.1, 0.24, DUST[e.surface ?? 'dirt']); })];
  }

  update(dt: number, camera: THREE.Vector3, view: SimView): void {
    const b = view.battle;
    if (!b) return;
    this.eye.copy(camera); this.time += dt;
    this.streaks.uniforms.uSoft.value = this.calm() ? 0.45 : 1;
    this.streaks.update(dt); this.clouds.update(dt, b, camera); this.wall.update(dt, b.zone.blue);
    if (view.fighters) for (const f of view.fighters) {
      const out = f.anim === 'out' ? 1 : 0;
      if (f.id >= MOST_IDS || out === this.wasOut[f.id]) continue;
      this.wasOut[f.id] = out;
      if (out) this.gone(f.pose.x, f.pose.y, f.pose.z);
    }
  }

  private far(x: number, y: number, z: number): number { return Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z); }

  private tracer(e: BattleEvents['tracer']): void {
    this.streaks.tracer(e.from, e.to, e.speed);
    // The pellets of one shot share a flash.
    if (e.by === this.lastBy && this.time - this.lastFlash < 0.02) return;
    this.lastBy = e.by; this.lastFlash = this.time;
    const { x, y, z } = e.from;
    this.streaks.glow(FLASH, x, y, z, e.gun === 'shotgun' || e.gun === 'sniper' ? 0.85 : 0.55, 0.055);
    if (this.far(x, y, z) < 40) this.puff(x, y, z, [0.8, 0.78, 0.74], 0.12, rnd(0.4, 0.7), 0.45, 0.2);
  }

  private impact(e: NoiseEvent): void {
    if (this.far(e.x, e.y, e.z) > IMPACTS_SEEN * (0.5 + this.k * 0.5)) return;
    const surface = e.surface ?? 'brick', color = DUST[surface];
    this.puffs(surface === 'metal' ? 1 : 4, e.x, e.y, e.z, 0.7, 0.5, color);
    if (surface === 'metal') this.sparks(8, e.x, e.y, e.z, 3.5, [1.5, 1, 0.5], 0.35);
    else this.sparks(4, e.x, e.y, e.z, 2.4, [color[0] * 0.7, color[1] * 0.7, color[2] * 0.7], 0.45);
  }

  private burst(e: BattleEvents['burst']): void {
    const { x, y, z } = e;
    if (e.kind === 'smoke') { this.puffs(6, x, y, z, 2, 0.5, [0.84, 0.82, 0.78]); return; }
    if (e.kind === 'stun') { this.streaks.glow(RING, x, y + 0.6, z, 13, 0.5); this.streaks.glow(BLAST, x, y + 0.6, z, 5, 0.3); this.sparks(14, x, y + 0.5, z, 5, [1.3, 1.25, 1.1], 0.5); return; }
    this.streaks.glow(BLAST, x, y + 0.9, z, 15, 0.38);
    this.sparks(26, x, y + 0.4, z, 10, [1.6, 0.9, 0.36], 0.8);
    this.puffs(13, x, y + 0.2, z, 5.5, 0.62, DUST.dirt, 2.6);
    for (let i = Math.round(9 * (0.45 + this.k * 0.55)); i > 0; i--) this.puff(x + rnd(-1, 1), y + rnd(0.4, 2), z + rnd(-1, 1), [0.3, 0.28, 0.26], 1.1, rnd(3.4, 5.6), rnd(1.6, 2.8), 0.6, rnd(1.6, 4));
    this.jolt(Math.max(0, 1 - this.far(x, y, z) / 48) * 0.85);
  }

  /** Somebody is out: dust, and bits of coloured paper as at a festival. */
  private gone(x: number, y: number, z: number): void {
    this.puffs(9, x, y + 0.5, z, 1.3, 0.55, [0.9, 0.86, 0.77], 1.5);
    for (const c of BITS) this.sparks(5, x, y + 1.1, z, 2.6, c, 0.9);
  }

  private puffs(n: number, x: number, y: number, z: number, spread: number, alpha: number, c: Rgb, size = 1): void {
    for (let i = Math.max(1, Math.round(n * (0.35 + this.k * 0.65))); i > 0; i--) {
      const a = Math.random() * 6.283, { p } = this;
      p.vx = Math.cos(a) * spread; p.vz = Math.sin(a) * spread;
      this.emit(x, y + 0.05, z, c, 0.22 * size, rnd(0.6, 1.2) * size, rnd(0.5, 1.1) * Math.sqrt(size), alpha, rnd(0.3, 1.2));
    }
  }

  private puff(x: number, y: number, z: number, c: Rgb, size: number, grow: number, life: number, alpha: number, rise = 0.5): void {
    this.p.vx = rnd(-0.5, 0.5); this.p.vz = rnd(-0.5, 0.5);
    this.emit(x, y, z, c, size, grow, life, alpha, rise);
  }

  /** The horizontal speed is already in the spawn. */
  private emit(x: number, y: number, z: number, c: Rgb, size: number, grow: number, life: number, alpha: number, rise: number): void {
    const { p } = this;
    p.x = x; p.y = y; p.z = z; p.vy = rise; p.size = size; p.grow = grow; p.life = life; p.drag = 2.2; p.gravity = 0.1; p.shape = PUFF;
    p.r = c[0]; p.g = c[1]; p.b = c[2]; p.a = alpha;
    this.pool.add(p);
  }

  private sparks(n: number, x: number, y: number, z: number, speed: number, c: Rgb, life: number): void {
    const { p } = this;
    for (let i = Math.max(2, Math.round(n * (0.35 + this.k * 0.65))); i > 0; i--) {
      p.x = x; p.y = y; p.z = z; p.vx = rnd(-speed, speed); p.vz = rnd(-speed, speed); p.vy = rnd(0.3, 1) * speed;
      p.size = rnd(0.06, 0.13); p.grow = 0; p.life = life * rnd(0.6, 1.2); p.drag = 0.9; p.gravity = 9; p.shape = SPARK;
      p.r = c[0]; p.g = c[1]; p.b = c[2]; p.a = 1;
      this.pool.add(p);
    }
  }

  /** Leaves no geometry or listener behind. */
  dispose(): void {
    for (const f of this.off) f();
    for (const m of [this.streaks.mesh, this.clouds.mesh, this.wall.mesh]) { m.geometry.dispose(); (m.material as THREE.ShaderMaterial).dispose(); }
    this.group.removeFromParent();
  }
}
