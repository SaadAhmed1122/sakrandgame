import * as THREE from 'three';
import type { CameraMode, CityService, CollisionService, SettingsService, SimView, VehicleId } from '../core/contracts';
import { clamp, lerp, wrapAngle } from '../core/contracts';

const CAR: Record<VehicleId, { dist: number; h: number }> = {
  motorbike: { dist: 4.6, h: 1.5 }, rickshaw: { dist: 5.6, h: 1.9 }, van: { dist: 6.4, h: 2 }, sedan: { dist: 6.3, h: 1.7 }, hatchback: { dist: 5.6, h: 1.7 }, truck: { dist: 12, h: 3.6 },
  tractor_trolley: { dist: 11, h: 3 }, bus: { dist: 13.5, h: 3.6 }, police_pickup: { dist: 7, h: 2.1 }, ambulance: { dist: 7, h: 2.3 },
  chingchi: { dist: 5.9, h: 2 }, loader: { dist: 6.5, h: 2 }, donkey_cart: { dist: 6.4, h: 1.9 },
};
const FEELERS = [0, -0.3, 0.3] as const;
const MODES: readonly CameraMode[] = ['chase', 'close', 'hood'];

/** Third-person camera. Yaw is the direction it looks, same convention as entity yaw. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0; pitch = -0.16; mode: CameraMode = 'chase';
  private zoom = 1; private dist = 4; private idle = 0; private fovKick = 0;
  private readonly focus = new THREE.Vector3(); private readonly want = new THREE.Vector3(); private readonly dir = new THREE.Vector3();
  private snapNext = true; private talk = 0;
  /** Someone the player talks with on foot: the camera moves in so that both faces fit. */
  partner: { x: number; z: number } | null = null;

  constructor(private readonly city: CityService, private readonly collision: CollisionService, private readonly settings: SettingsService, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(settings.value.fov, aspect, 0.25, 6000);
  }

  snap(yaw: number): void { this.yaw = yaw; this.pitch = -0.14; this.idle = 9; this.snapNext = true; }
  cycleMode(): void { this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]!; }
  /** In hood view the driver would block the picture. */
  get firstPerson(): boolean { return this.mode === 'hood'; }

  update(view: SimView, alpha: number, dt: number, look: { dx: number; dy: number }, zoom: number, shake: THREE.Vector3): void {
    const v = view.player.vehicleId === null ? null : view.vehicles.find((c) => c.id === view.player.vehicleId) ?? null;
    const p = v ? v.pose : view.player.pose, x = lerp(p.px, p.x, alpha), y = lerp(p.py, p.y, alpha), z = lerp(p.pz, p.z, alpha), body = p.pyaw + wrapAngle(p.yaw - p.pyaw) * alpha;
    this.yaw = wrapAngle(this.yaw + look.dx); this.pitch = clamp(this.pitch + look.dy, -1.15, 0.6);
    this.zoom = clamp(this.zoom * (1 + zoom * 0.1), 0.6, 1.8);
    this.idle = Math.abs(look.dx) + Math.abs(look.dy) > 0.0005 ? 0 : this.idle + dt;
    if (v) this.followVehicle(body, v.speed, dt);
    this.converse(v ? null : this.partner, p, dt);
    const speed = v ? Math.abs(v.speed) : 0;
    this.fovKick = lerp(this.fovKick, this.settings.value.reducedMotion ? 0 : clamp((speed - 8) / 30, 0, 1) * 9, 1 - Math.exp(-dt * 3));
    this.camera.fov = this.settings.value.fov + this.fovKick; this.camera.updateProjectionMatrix();
    if (v && this.mode === 'hood') this.hood(x, y, z, body, CAR[v.type].h); else this.orbit(x, y, z, v ? CAR[v.type] : null, dt);
    this.camera.position.add(shake);
    this.snapNext = false;
  }

  private converse(who: { x: number; z: number } | null, p: { x: number; z: number; px: number; pz: number }, dt: number): void {
    const still = who !== null && Math.hypot(p.x - p.px, p.z - p.pz) < 0.01;
    this.talk = lerp(this.talk, still ? 1 : 0, 1 - Math.exp(-dt * 4));
    if (!who || !still || this.idle < 0.8) return;
    const line = Math.atan2(who.x - p.x, who.z - p.z), side = wrapAngle(this.yaw - line) < 0 ? -0.5 : 0.5;
    const k = 1 - Math.exp(-dt * 3);
    this.yaw = wrapAngle(this.yaw + wrapAngle(line + side - this.yaw) * k);
    this.pitch = lerp(this.pitch, -0.06, k);
  }

  private followVehicle(body: number, speed: number, dt: number): void {
    if (this.idle < 1.1 || Math.abs(speed) < 1.2) return;
    const goal = speed < -1.2 ? body + Math.PI : body;
    this.yaw = wrapAngle(this.yaw + wrapAngle(goal - this.yaw) * (1 - Math.exp(-dt * 2.6)));
    this.pitch = lerp(this.pitch, -0.17, 1 - Math.exp(-dt * 1.4));
  }

  private hood(x: number, y: number, z: number, body: number, h: number): void {
    this.camera.position.set(x + Math.sin(body) * 0.4, y + Math.max(1.25, h * 0.72), z + Math.cos(body) * 0.4);
    const yaw = this.idle > 1.1 ? body : this.yaw, c = Math.cos(this.pitch * 0.6);
    this.camera.lookAt(this.want.copy(this.camera.position).add(this.dir.set(Math.sin(yaw) * c, Math.sin(this.pitch * 0.6) + 0.04, Math.cos(yaw) * c)));
  }

  private orbit(x: number, y: number, z: number, car: { dist: number; h: number } | null, dt: number): void {
    const close = this.mode === 'close' ? 0.68 : 1, dist = (car ? car.dist : 3.9 - 1.5 * this.talk) * close * this.zoom, h = car ? car.h * 0.85 : 1.55;
    this.want.set(x, y + h, z);
    // The focus trails a little, vertically most, so bumps do not shake the picture.
    const k = this.snapNext ? 1 : 1 - Math.exp(-dt * 22), ky = this.snapNext ? 1 : 1 - Math.exp(-dt * 9);
    this.focus.x = lerp(this.focus.x, this.want.x, k); this.focus.z = lerp(this.focus.z, this.want.z, k); this.focus.y = lerp(this.focus.y, this.want.y, ky);
    const cp = Math.cos(this.pitch), reach = car ? 0 : 0.42;
    this.dir.set(-Math.sin(this.yaw) * cp, -Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    // Right of the camera is (-cos, sin). The shoulder offset must not start the view ray behind a wall.
    const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw), side = reach && Math.min(reach, Math.max(0, this.collision.raycast(this.focus.x, this.focus.y, this.focus.z, rx, 0, rz, reach + 0.3) - 0.3));
    const fx = this.focus.x - Math.cos(this.yaw) * side, fz = this.focus.z + Math.sin(this.yaw) * side;
    // Three parallel rays: a wall beside the line of sight must not fill the picture either.
    let hit = Infinity;
    for (const o of FEELERS) hit = Math.min(hit, this.collision.raycast(fx + rx * o, this.focus.y, fz + rz * o, this.dir.x, this.dir.y, this.dir.z, dist + 0.3));
    const free = Math.max(0.7, Math.min(dist, hit - 0.3));
    this.dist = this.snapNext || free < this.dist ? free : lerp(this.dist, free, 1 - Math.exp(-dt * 4));
    const cx = fx + this.dir.x * this.dist, cz = fz + this.dir.z * this.dist, ground = this.city.groundHeight(cx, cz, y) + 0.3;
    this.camera.position.set(cx, Math.max(ground, this.focus.y + this.dir.y * this.dist), cz);
    this.camera.lookAt(fx, this.focus.y, fz);
  }
}
