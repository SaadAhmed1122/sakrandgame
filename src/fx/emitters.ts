import { QUALITY } from '../data/quality';
import type { GameEvents, Quality, SimView, VehicleView } from '../core/contracts';
import { makeSpawn, PUFF, SPARK, type Particles } from './particles';

const DUST = [0.76, 0.64, 0.47] as const;
const FIREWORKS = [[1, 0.36, 0.24], [1, 0.76, 0.28], [0.4, 0.82, 1], [0.55, 1, 0.55], [1, 0.55, 0.85], [1, 0.95, 0.8]] as const;
const SOFTNESS: Readonly<Record<string, number>> = { dirt: 1, field: 1, brick: 0.35, water: 0, asphalt: 0.14 };
const NEAR = 85, SMOKE_FAR = 2600;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
/** Half the axle track and distance from the middle to the rear axle, for wheel dust. */
const REAR: Readonly<Record<VehicleView['type'], readonly [number, number]>> = { motorbike: [0, 0.6], rickshaw: [0.55, 0.8], van: [0.75, 1.3], sedan: [0.75, 1.35], hatchback: [0.6, 1.1], truck: [1, 2.6], tractor_trolley: [0.8, 0.9], bus: [1, 3], police_pickup: [0.8, 1.6], ambulance: [0.8, 1.6], chingchi: [0.55, 0.7], loader: [0.75, 1.1], donkey_cart: [0.55, 0.95] };

interface Shell { x: number; y: number; z: number; delay: number; rise: number }
export type SurfaceLookup = (x: number, z: number) => string;

/** Turns what happens in the simulation into particles. */
export class Emitters {
  private readonly p = makeSpawn();
  private readonly sources: { x: number; y: number; z: number; wait: number }[] = [];
  private readonly shells: Shell[] = [];
  private readonly k: number;

  constructor(private readonly pool: Particles, quality: Quality, private readonly surface: SurfaceLookup | null) { this.k = QUALITY[quality].effects.emit; }

  addSource(x: number, y: number, z: number): void { this.sources.push({ x, y, z, wait: Math.random() }); }

  update(view: SimView | null, camX: number, camZ: number, dt: number, wet: number): void {
    if (view) for (const v of view.vehicles) this.vehicle(v, camX, camZ, dt, wet);
    this.chimneys(camX, camZ, dt);
    this.fireworks(dt);
  }

  private vehicle(v: VehicleView, camX: number, camZ: number, dt: number, wet: number): void {
    const p = v.pose, d = Math.hypot(p.x - camX, p.z - camZ);
    if (d > NEAR) return;
    const speed = Math.abs(v.speed);
    if (v.health < 0.4) this.engineSmoke(v, dt);
    if (speed < 3 || p.y > 2) return;
    const soft = this.surface ? SOFTNESS[this.surface(p.x, p.z)] ?? 0.14 : 0.35;
    const slide = v.braking && speed > 7 ? 2 : 1;
    let count = speed * soft * slide * (1 - wet) * this.k * dt * 1.7 * (1 - d / NEAR);
    for (; count > Math.random(); count -= 1) this.wheelDust(v, speed, soft);
  }

  private wheelDust(v: VehicleView, speed: number, soft: number): void {
    const { p } = this, pose = v.pose, [half, back] = REAR[v.type], side = Math.random() < 0.5 ? -half : half;
    const s = Math.sin(pose.yaw), c = Math.cos(pose.yaw), b = back * Math.sign(v.speed);
    p.x = pose.x - s * b - c * side; p.z = pose.z - c * b + s * side; p.y = pose.y + 0.2;
    p.vx = s * v.speed * 0.22 + rnd(-0.8, 0.8); p.vz = c * v.speed * 0.22 + rnd(-0.8, 0.8); p.vy = rnd(0.3, 1.1);
    p.size = 0.6; p.grow = rnd(1.8, 3.4) + speed * 0.05; p.life = rnd(1.1, 2.4); p.drag = 1.4; p.gravity = 0.05; p.shape = PUFF;
    [p.r, p.g, p.b] = DUST; p.a = 0.16 + soft * 0.24;
    this.pool.add(p);
  }

  private engineSmoke(v: VehicleView, dt: number): void {
    const hurt = 1 - v.health / 0.4;
    if (Math.random() > dt * (9 + hurt * 24) * (0.5 + this.k * 0.5)) return;
    const { p } = this, pose = v.pose, front = REAR[v.type][1] * (v.type === 'motorbike' ? 0 : 1.1);
    p.x = pose.x + Math.sin(pose.yaw) * front + rnd(-0.2, 0.2); p.z = pose.z + Math.cos(pose.yaw) * front + rnd(-0.2, 0.2); p.y = pose.y + 1.3;
    p.vx = Math.sin(pose.yaw) * v.speed * 0.35; p.vz = Math.cos(pose.yaw) * v.speed * 0.35; p.vy = rnd(1.3, 2.2);
    p.size = 0.35; p.grow = rnd(1.4, 2.6); p.life = rnd(1.2, 2.4); p.drag = 1.1; p.gravity = -0.3; p.shape = PUFF;
    p.r = p.g = p.b = 0.62 - hurt * 0.5; p.a = 0.4 + hurt * 0.25;
    this.pool.add(p);
  }

  private chimneys(camX: number, camZ: number, dt: number): void {
    const { p } = this;
    for (const s of this.sources) {
      if (Math.hypot(s.x - camX, s.z - camZ) > SMOKE_FAR * (0.4 + this.k * 0.6) || (s.wait -= dt) > 0) continue;
      s.wait = rnd(0.5, 0.8) / (0.4 + this.k * 0.6);
      p.x = s.x + rnd(-0.4, 0.4); p.y = s.y; p.z = s.z + rnd(-0.4, 0.4);
      p.vx = rnd(-0.3, 0.3); p.vy = rnd(2.8, 4); p.vz = rnd(-0.3, 0.3);
      p.size = 2; p.grow = rnd(13, 21); p.life = rnd(12, 17); p.drag = 0.18; p.gravity = 0; p.shape = PUFF;
      p.r = 0.36; p.g = 0.34; p.b = 0.33; p.a = 0.5;
      this.pool.add(p);
    }
  }

  private puffs(n: number, x: number, y: number, z: number, spread: number, alpha: number): void {
    const { p } = this;
    for (let i = 0; i < Math.max(1, Math.round(n * this.k)); i++) {
      const a = Math.random() * 6.283;
      p.x = x; p.y = y + 0.15; p.z = z; p.vx = Math.cos(a) * spread; p.vz = Math.sin(a) * spread; p.vy = rnd(0.2, 0.9);
      p.size = 0.3; p.grow = rnd(0.7, 1.5) * (0.6 + spread * 0.4); p.life = rnd(0.6, 1.3); p.drag = 2.4; p.gravity = 0.1; p.shape = PUFF;
      [p.r, p.g, p.b] = DUST; p.a = alpha;
      this.pool.add(p);
    }
  }

  footstep(e: GameEvents['footstep']): void {
    if (e.surface === 'asphalt' || e.surface === 'water') return;
    this.puffs(e.run ? 2 : 1, e.x, e.y, e.z, 0.4, e.run ? 0.3 : 0.16);
  }

  knockdown(e: GameEvents['knockdown']): void { this.puffs(9, e.x, e.y, e.z, 1.6, 0.4); }

  /** `impulse` is the change of speed in m/s. */
  collision(e: GameEvents['collision']): void {
    if (e.impulse < 2) return;
    const { p } = this, n = Math.round(Math.min(34, e.impulse * 3.2) * this.k) + 3, v = 2 + e.impulse * 0.5;
    for (let i = 0; i < n; i++) {
      p.x = e.x; p.y = e.y; p.z = e.z; p.vx = rnd(-v, v); p.vz = rnd(-v, v); p.vy = rnd(0.5, 4.5);
      p.size = rnd(0.09, 0.2); p.grow = 0; p.life = rnd(0.25, 0.75); p.drag = 0.9; p.gravity = 9; p.shape = SPARK;
      p.r = 1.5; p.g = 0.95; p.b = 0.42; p.a = 1;
      this.pool.add(p);
    }
    this.puffs(Math.min(8, e.impulse), e.x, Math.max(0, e.y - 0.4), e.z, 1.2, 0.3);
  }

  launch(e: GameEvents['fireworks']): void {
    if (this.shells.length < 14) this.shells.push({ x: e.x, y: Math.max(e.y, 34 + Math.random() * 22), z: e.z, delay: 0.9, rise: e.y });
  }

  private fireworks(dt: number): void {
    const { p } = this;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i]!;
      s.delay -= dt;
      const t = Math.min(1, 1 - s.delay / 0.9);
      p.x = s.x; p.y = s.rise + (s.y - s.rise) * (1 - (1 - t) * (1 - t)); p.z = s.z; p.vx = rnd(-0.5, 0.5); p.vz = rnd(-0.5, 0.5); p.vy = -2;
      p.size = 0.7; p.grow = -0.5; p.life = 0.45; p.drag = 0.5; p.gravity = 1; p.shape = SPARK; p.r = 1.3; p.g = 0.9; p.b = 0.5; p.a = 0.9;
      this.pool.add(p);
      if (s.delay <= 0) { this.burst(s); this.shells.splice(i, 1); }
    }
  }

  private burst(s: Shell): void {
    const { p } = this, n = Math.round(130 * (0.35 + this.k * 0.65)), power = rnd(13, 20);
    const a = FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)]!, b = FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)]!;
    p.x = s.x; p.y = s.y; p.z = s.z; p.shape = SPARK; p.a = 1;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), phi = i * 2.39996, inner = i % 3 === 0, v = power * (inner ? 0.55 : 1) * rnd(0.92, 1.06), c = inner ? b : a;
      p.vx = Math.cos(phi) * r * v; p.vy = y * v; p.vz = Math.sin(phi) * r * v;
      p.size = rnd(0.9, 1.5); p.grow = -0.4; p.life = rnd(1.4, 2.5); p.drag = 1.15; p.gravity = 3.4;
      p.r = c[0] * 1.5; p.g = c[1] * 1.5; p.b = c[2] * 1.5;
      this.pool.add(p);
    }
    p.size = 14; p.grow = 6; p.life = 0.3; p.vx = p.vy = p.vz = 0; p.a = 0.5; // the flash
    this.pool.add(p);
  }

  reset(): void { this.shells.length = 0; }
}
