import * as THREE from 'three';
import { AIM, type BattleView } from '../core/battle';
import type { CityService, CollisionService, NpcView, SettingsService, SimView } from '../core/contracts';
import { clamp, lerp, wrapAngle } from '../core/contracts';

const FAR_BACK = 3.1, AIMING_BACK = 1.55, AIR_BACK = 7, PLANE_BACK = 34, WATCH_BACK = 4.2, GAP = 0.25;
const PITCH = 1.25, AIM_FOV = 0.78;
/** Above this share of a raised sight a real scope takes over the picture. */
const THROUGH_SCOPE = 0.85;

/** Over the right shoulder. The middle of the picture lies on the same line as the bullets, see AIM. */
export class BattleCamera {
  /** Looking through a scope: the player's own head must not be drawn. */
  scoped = false; /** Turning is slower with more zoom. */ lookScale = 1;
  private back = FAR_BACK; private height: number = AIM.stand; private up = 0; private readonly dir = new THREE.Vector3(); private readonly from = new THREE.Vector3();

  constructor(private readonly city: CityService, private readonly collision: CollisionService, private readonly settings: SettingsService) {}

  reset(): void { this.back = FAR_BACK; this.height = AIM.stand; this.up = 0; this.scoped = false; this.lookScale = 1; }

  static clampPitch(p: number): number { return clamp(p, -PITCH, PITCH); }

  update(camera: THREE.PerspectiveCamera, view: SimView, b: BattleView, alpha: number, dt: number, yaw: number, pitch: number, shake: THREE.Vector3): void {
    const who = this.subject(view, b), me = who === view.player, p = who.pose, x = lerp(p.px, p.x, alpha), y = lerp(p.py, p.y, alpha), z = lerp(p.pz, p.z, alpha);
    const s = b.me, ease = 1 - Math.exp(-dt * 14), crouched = who.anim.startsWith('gun_crouch') || who.anim.startsWith('crouch') || who.anim === 'heal';
    this.height = lerp(this.height, crouched ? AIM.crouch : AIM.stand, ease);
    this.up = lerp(this.up, me && s.ads && s.mode === 'ground' ? 1 : 0, ease);
    this.scoped = me && s.scope > 1 && this.up > THROUGH_SCOPE;
    const kick = me ? s.kickYaw : 0, vy = yaw + kick, vp = clamp(pitch + (me ? s.kickPitch : 0), -1.45, 1.45), cp = Math.cos(vp);
    this.dir.set(Math.sin(vy) * cp, Math.sin(vp), Math.cos(vy) * cp);
    const zoom = this.scoped ? s.scope : lerp(1, 1 / AIM_FOV, this.up);
    this.lookScale = 1 / zoom;
    camera.fov = (Math.atan(Math.tan((this.settings.value.fov * Math.PI) / 360) / zoom) * 360) / Math.PI; camera.updateProjectionMatrix();
    this.place(camera, x, y, z, yaw, me && s.mode === 'ground', this.distance(who, me, s.mode, b), 1 - Math.exp(-dt * 8));
    if (!this.scoped) camera.position.add(shake);
    camera.lookAt(this.from.copy(camera.position).add(this.dir));
  }

  private subject(view: SimView, b: BattleView): NpcView {
    return b.watching === null ? view.player : view.npcs.find((n) => n.id === b.watching) ?? view.player;
  }

  private distance(who: NpcView, me: boolean, mode: BattleView['me']['mode'], b: BattleView): number {
    if (!me) return !who.visible ? PLANE_BACK : who.anim === 'skydive' || who.anim === 'chute' ? AIR_BACK : WATCH_BACK; // unseen means: still on board
    if (b.watching !== null) return WATCH_BACK;
    return mode === 'plane' ? PLANE_BACK : mode === 'fall' || mode === 'chute' ? AIR_BACK : lerp(FAR_BACK, AIMING_BACK, this.up);
  }

  private place(camera: THREE.PerspectiveCamera, x: number, y: number, z: number, yaw: number, shoulder: boolean, want: number, ease: number): void {
    const h = y + this.height, rx = -Math.cos(yaw), rz = Math.sin(yaw), d = this.dir;
    const side = shoulder ? clamp(this.collision.raycast(x, h, z, rx, 0, rz, AIM.side + AIM.wallGap) - AIM.wallGap, 0, AIM.side) : 0, fx = x + rx * side, fz = z + rz * side;
    if (this.scoped) { camera.position.set(fx, h, fz); return; }
    let free = Math.min(want, this.collision.raycast(fx, h, fz, -d.x, -d.y, -d.z, want + GAP) - GAP);
    // Closer instead of higher where the ground is in the way: the picture must stay on the line of the bullets.
    if (d.y > 0) free = Math.min(free, (h - this.city.groundHeight(fx - d.x * free, fz - d.z * free, y) - GAP) / d.y);
    free = Math.max(0.35, free);
    this.back = free < this.back ? free : lerp(this.back, free, ease);
    camera.position.set(fx - d.x * this.back, h - d.y * this.back, fz - d.z * this.back);
  }

  /** Behind the back of whom one watches. */
  static follow(yaw: number, target: number, dt: number): number { return wrapAngle(yaw + wrapAngle(target - yaw) * (1 - Math.exp(-dt * 3))); }
}
