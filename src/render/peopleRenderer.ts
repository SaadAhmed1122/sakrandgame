import * as THREE from 'three';
import type { AnimId, CharacterId, NpcView, Quality, SimView } from '../core/contracts';
import { CHARACTER_IDS, isWoman, lerp, wrapAngle } from '../core/contracts';
import { postureOf } from '../data/balance';
import { QUALITY } from '../data/quality';
import { fetchOk, type AssetPack, type CharacterEntry } from './assetPack';
import type { VehicleRenderer } from './entityRenderer';
import type { ContactShadows } from './contactShadows';
import { InstancePool } from './instancePool';
import type { Materials } from './materials';

const CAP = 48, FADE = 0.18, CONTACT_REACH = 40;
/** Shalwar kameez colours seen in the reference photos, sRGB. */
const CLOTH = [0xe9e4d8, 0xcfc6b2, 0x9fb3c4, 0x6f7f8c, 0xb7a487, 0x8a9a86, 0x4c5563, 0xd9d3c6, 0x7b6a58, 0xa9b8a0, 0x2f3a4c, 0xc7b8a6];
/** The player's own suits, indexed by PlayerView.cloth: starting suit, white, sky, bottle green, festival maroon (data/shops.ts). */
const OUTFIT = [0x9fb3c4, 0xf1eee6, 0x7fb4dc, 0x1f5a42, 0x7a2036];
const CLOTH_W = [0xa62b3c, 0x2f5f8f, 0xc28a2a, 0x3b7a5a, 0x7a3f7a, 0xd0d0c8, 0xb5533c, 0x1f3f5f];

/** Seats of passengers in the order they fill up, and whether they look backwards. Women sit at the back together. */
const SEATS = [['Seat_Passenger', false], ['Seat_PassengerBack', true], ['Seat_Passenger2', false], ['Seat_PassengerBack2', true]] as const;
const RIDERS: readonly CharacterId[] = ['man_a', 'man_young', 'man_cap', 'man_b', 'labourer', 'man_ajrak', 'elder'];
const RIDERS_BACK: readonly CharacterId[] = ['woman_abaya', 'woman_a', 'woman_elder', 'woman_b', 'woman_abaya'];
/** People differ in height by this much either way. */
const HEIGHT = 0.045;

interface AnimState { clip: AnimId; time: number; prevRow: number; fade: number; seen: number }
interface Model { scale: number; near: InstancePool; far: InstancePool | null; nearAnim: THREE.InstancedBufferAttribute; farAnim: THREE.InstancedBufferAttribute | null }

/** Crowd rendering: bone matrices live in a texture, every body type is one instanced draw. */
export class PeopleRenderer {
  readonly group = new THREE.Group();
  hidePlayer = false;
  private lodAt: number;
  private readonly models = new Map<CharacterId, Model>();
  private readonly states = new Map<number, AnimState>();
  private readonly m = new THREE.Matrix4(); private readonly seat = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1); private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly frustum = new THREE.Frustum(); private readonly pv = new THREE.Matrix4(); private readonly sphere = new THREE.Sphere();
  private readonly turned = new THREE.Matrix4().makeRotationY(Math.PI);
  private frame = 0;

  private constructor(pack: AssetPack, materials: Materials, private readonly info: CharacterEntry, bones: THREE.DataTexture, private readonly quality: Quality) {
    this.lodAt = QUALITY[quality].personLod;
    const extra = { uBones: { value: bones } }, mat = materials.uber(['ANIMATED'], extra), depth = materials.depth('ANIMATED', extra);
    for (const id of CHARACTER_IDS) {
      if (!pack.has(`CHAR_${id}`)) { console.warn(`No model for character ${id}`); continue; }
      const make = (name: string, cast: boolean): [InstancePool, THREE.InstancedBufferAttribute] => {
        const p = new InstancePool(pack.geometry(name), mat, CAP), a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage); p.mesh.geometry.setAttribute('aAnim', a);
        p.mesh.castShadow = cast && QUALITY[quality].shadow.live; p.mesh.receiveShadow = true; p.mesh.customDepthMaterial = depth; this.group.add(p.mesh); return [p, a];
      };
      const [near, nearAnim] = make(`CHAR_${id}`, true), lod = pack.has(`CHAR_${id}_LOD1`) ? make(`CHAR_${id}_LOD1`, false) : null;
      this.models.set(id, { scale: pack.manifest.characters.scale?.[id] ?? 1, near, nearAnim, far: lod?.[0] ?? null, farAnim: lod?.[1] ?? null });
    }
  }

  static async load(pack: AssetPack, materials: Materials, quality: Quality): Promise<PeopleRenderer | null> {
    const info = pack.manifest.characters.base;
    if (!info) { console.warn('No characters in the asset pack'); return null; }
    const data = new Uint16Array(await (await fetchOk(`${pack.base}bones.bin`)).arrayBuffer());
    const t = new THREE.DataTexture(data, info.bones * 3, info.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    t.needsUpdate = true;
    return new PeopleRenderer(pack, materials, info, t, quality);
  }

  /** 1 is normal; less shows simple models closer to the camera. */
  setDetail(k: number): void { this.lodAt = QUALITY[this.quality].personLod * k; }

  update(view: SimView, alpha: number, dt: number, camera: THREE.PerspectiveCamera, vehicles: VehicleRenderer, contact: ContactShadows): void {
    this.frame++;
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pv);
    for (const m of this.models.values()) { m.near.begin(); m.far?.begin(); }
    const p = view.player;
    if (p.vehicleId === null && p.visible && !this.hidePlayer) this.person(p, alpha, dt, camera, contact);
    for (const n of view.npcs) if (n.visible) this.person(n, alpha, dt, camera, contact);
    for (const v of view.vehicles) if (v.driver) this.seated(v, alpha, dt, camera, vehicles, p.vehicleId === v.id && this.hidePlayer, p.cloth);
    for (const m of this.models.values()) {
      m.near.end(); m.far?.end();
      for (const [pool, a] of [[m.near, m.nearAnim], [m.far, m.farAnim]] as const) if (pool?.count && a) { a.clearUpdateRanges(); a.addUpdateRange(0, pool.count * 4); a.needsUpdate = true; }
    }
    if (this.frame % 600 === 0) for (const [id, s] of this.states) if (this.frame - s.seen > 300) this.states.delete(id);
  }

  private person(n: NpcView, a: number, dt: number, camera: THREE.PerspectiveCamera, contact: ContactShadows): void {
    const o = n.pose;
    this.m.compose(this.v.set(lerp(o.px, o.x, a), lerp(o.py, o.y, a), lerp(o.pz, o.z, a)), this.q.setFromAxisAngle(this.up, o.pyaw + wrapAngle(o.yaw - o.pyaw) * a), this.one);
    if (this.v.distanceTo(camera.position) < CONTACT_REACH) contact.add(this.v.x, this.v.y, this.v.z, o.yaw, 0.1, 0.06, 0.42, 0.62);
    this.draw(n.id, n.char, n.cloth, n.anim, n.animRate, dt, camera);
  }

  private seated(v: SimView['vehicles'][number], a: number, dt: number, camera: THREE.PerspectiveCamera, vehicles: VehicleRenderer, hideDriver: boolean, outfit: number): void {
    const e = vehicles.empties(v.type), at = e.Seat_Driver;
    if (!at) return;
    const d = Math.hypot(v.pose.x - camera.position.x, v.pose.z - camera.position.z);
    if (d > 60) return;
    vehicles.poseMatrix(v.pose, a, this.seat);
    if (!hideDriver && v.driver) { this.m.makeTranslation(at[0], at[1], at[2]).premultiply(this.seat); this.draw(-v.id * 8 - 1, v.driver, v.driver === 'player' ? outfit : v.id, postureOf(v.type), 1, dt, camera); }
    for (let i = 0, n = Math.min(v.passengers, QUALITY[this.quality].riders); i < n; i++) {
      const [seat, back] = SEATS[i]!, p = e[seat];
      if (!p) continue;
      const who = back ? RIDERS_BACK : RIDERS;
      this.m.makeTranslation(p[0], p[1], p[2]); if (back) this.m.multiply(this.turned);
      this.m.premultiply(this.seat); this.draw(-v.id * 8 - 2 - i, who[(v.id + i * 3) % who.length]!, v.id * 5 + i * 3, 'sit', 1, dt, camera);
    }
  }

  private draw(id: number, char: CharacterId, cloth: number, anim: AnimId, rate: number, dt: number, camera: THREE.PerspectiveCamera): void {
    const model = this.models.get(char);
    if (!model) return;
    const state = this.advance(id, anim, rate, dt);
    this.sphere.center.setFromMatrixPosition(this.m); this.sphere.center.y += 0.9; this.sphere.radius = 1.6;
    if (!this.frustum.intersectsSphere(this.sphere)) return;
    const far = this.sphere.center.distanceTo(camera.position) > this.lodAt && model.far, pool = far ? model.far! : model.near, attr = far ? model.farAnim! : model.nearAnim;
    if (pool.count >= pool.capacity) return;
    this.m.scale(this.v.setScalar(model.scale * (char === 'player' ? 1 : 1 + HEIGHT * (((Math.abs(id) * 7) % 13) / 6 - 1))));
    const clip = this.info.clips[state.clip]!, f = state.time * clip.fps, i = Math.min(Math.floor(f), clip.frames - 1), j = Math.min(i + 1, clip.frames - 1), arr = attr.array as Float32Array, o = pool.count * 4;
    if (state.fade > 0) { arr[o] = state.prevRow; arr[o + 1] = clip.row + i; arr[o + 2] = 1 - state.fade / FADE; } else { arr[o] = clip.row + i; arr[o + 1] = clip.row + j; arr[o + 2] = f - i; }
    const set = isWoman(char) ? CLOTH_W : CLOTH;
    pool.push(this.m.elements, 0, cloth, 0, char === 'player' ? OUTFIT[cloth] ?? OUTFIT[0]! : set[Math.abs(cloth) % set.length]!, 0);
  }

  private advance(id: number, anim: AnimId, rate: number, dt: number): AnimState {
    let s = this.states.get(id);
    const known = this.info.clips[anim] ? anim : 'idle';
    if (!s) this.states.set(id, (s = { clip: known, time: this.info.clips[known]!.loop ? (Math.abs(id) * 0.37) % this.info.clips[known]!.seconds : 0, prevRow: 0, fade: 0, seen: 0 }));
    s.seen = this.frame;
    if (s.clip !== known) {
      const old = this.info.clips[s.clip]!;
      s.prevRow = old.row + Math.min(Math.round(s.time * old.fps), old.frames - 1); s.fade = FADE; s.clip = known; s.time = 0;
    }
    const c = this.info.clips[known]!;
    s.time += dt * rate; s.fade = Math.max(0, s.fade - dt);
    s.time = c.loop ? ((s.time % c.seconds) + c.seconds) % c.seconds : Math.min(s.time, c.seconds);
    return s;
  }
}
