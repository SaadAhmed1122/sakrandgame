import * as THREE from 'three';
import { GUN_IDS, type FighterView } from '../core/battle';
import type { AnimId, CarryId, CharacterId, NpcView, Quality, SimView } from '../core/contracts';
import { CHARACTER_IDS, isWoman, lerp, wrapAngle } from '../core/contracts';
import { postureOf } from '../data/balance';
import { QUALITY } from '../data/quality';
import type { Faces } from './faces';
import { fetchOk, type AssetPack, type CharacterEntry } from './assetPack';
import type { VehicleRenderer } from './entityRenderer';
import type { ContactShadows } from './contactShadows';
import { FrameInstances } from './frameInstances';
import { Gear, GEAR_ROOM } from './gear';
import { Held, HELD_ROOM } from './held';
import { InstancePool } from './instancePool';
import type { EnvUniforms, Materials } from './materials';
import { lightOn } from './nightLights';
import { hasStrands, splitStrands } from './strands';

const CAP = 48, CROWD_CAP = 96, FADE = 0.18, CONTACT_REACH = 40;
/** Shalwar kameez colours seen in the reference photos, sRGB. */
const CLOTH = [0xe9e4d8, 0xcfc6b2, 0x9fb3c4, 0x6f7f8c, 0xb7a487, 0x8a9a86, 0x4c5563, 0xd9d3c6, 0x7b6a58, 0xa9b8a0, 0x2f3a4c, 0xc7b8a6];
/** The player's own suits, indexed by PlayerView.cloth: starting suit, white, sky, bottle green, festival maroon (data/shops.ts). */
const OUTFIT = [0x9fb3c4, 0xf1eee6, 0x7fb4dc, 0x1f5a42, 0x7a2036];
/** The young man of the story starts in a charcoal suit with a touch of plum; suits that he buys are the same as above. */
const YOUNG_SUIT = 0x4b4549, YOUNG = 'CHAR_player_young';
const CLOTH_W = [0x8e3440, 0x35597a, 0xb08a4a, 0x4b7560, 0x6d4a6e, 0xc9c5ba, 0xa5654f, 0x2a4157];

/** Two very simple bodies stand in for everybody far away: one draw call for all men, one for all women. */
const CROWD = { man: 'CHAR_man_a_LOD2', woman: 'CHAR_woman_b_LOD2' } as const;
/** Clothes that do not depend on the person, for the far bodies. */
const CROWD_CLOTH: Partial<Record<CharacterId, number>> = { woman_abaya: 0x17161a, student_m: 0xe6e6e2, student_f: 0xe6e6e2, police: 0x4a5a6c };

/** Seats of passengers in the order they fill up, and whether they look backwards. Women sit at the back together. */
const SEATS = [['Seat_Passenger', false], ['Seat_PassengerBack', true], ['Seat_Passenger2', false], ['Seat_PassengerBack2', true]] as const;
const RIDERS: readonly CharacterId[] = ['man_a', 'man_young', 'man_cap', 'man_b', 'labourer', 'man_ajrak', 'elder'];
const RIDERS_BACK: readonly CharacterId[] = ['woman_abaya', 'woman_a', 'woman_elder', 'woman_b', 'woman_abaya'];
/** People differ in height by this much either way. */
const HEIGHT = 0.045;

/** Recorded variants that only the picture knows: women walk and stand in their own way, and some men fold their arms. */
type ClipId = AnimId | 'walk_w' | 'idle_w' | 'idle_folded';
const FOLDED = 4;
function variant(anim: AnimId, char: CharacterId, id: number, busy: boolean): ClipId {
  if (isWoman(char)) return anim === 'walk' ? 'walk_w' : anim === 'idle' ? 'idle_w' : anim;
  return anim === 'idle' && !busy && char !== 'player' && char !== 'police' && Math.abs(id) % FOLDED === 1 ? 'idle_folded' : anim;
}

interface AnimState { clip: ClipId; time: number; prevRow: number; fade: number; seen: number }
/** The story is played by a young man of eighteen; in a battle the player is the grown man (docs/DECISIONS.md, D77). */
export const isYoung = (char: CharacterId, battle: boolean): boolean => char === 'player' && !battle;

interface Model { scale: number; near: InstancePool; far: InstancePool }

/** Crowd rendering: bone matrices live in a texture, every body type is one instanced draw. */
export class PeopleRenderer {
  readonly group = new THREE.Group();
  hidePlayer = false;
  /** Blinking and speaking; without it faces stay still. */ faces: Faces | null = null;
  private lodAt: number; private crowdAt: number;
  private readonly models = new Map<CharacterId, Model>();
  private readonly pools: InstancePool[] = [];
  private readonly men: InstancePool; private readonly women: InstancePool; private readonly held: Held; private readonly gear: Gear;
  private readonly states = new Map<number, AnimState>();
  private readonly m = new THREE.Matrix4(); private readonly seat = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1); private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly frustum = new THREE.Frustum(); private readonly pv = new THREE.Matrix4(); private readonly sphere = new THREE.Sphere();
  private readonly turned = new THREE.Matrix4().makeRotationY(Math.PI);
  private frame = 0; private battle = false; private readonly young: Model | null; private readonly env: EnvUniforms;

  private constructor(pack: AssetPack, materials: Materials, private readonly info: CharacterEntry, bones: THREE.DataTexture, table: Uint16Array, private readonly quality: Quality) {
    this.env = materials.env; this.lodAt = QUALITY[quality].personLod; this.crowdAt = QUALITY[quality].personCrowd;
    const fine = QUALITY[quality].finePeople, crowd = QUALITY[quality].fineCrowd, extra = { uBones: { value: bones } }, mat = materials.uber(['ANIMATED'], extra), real = fine ? [materials.uber(['ANIMATED', 'INSIDE'], extra), materials.uber(['ANIMATED', 'STRANDS', 'INSIDE'], extra)] : [mat, materials.uber(['ANIMATED', 'STRANDS'], extra)], depth = materials.depth('ANIMATED', extra), live = QUALITY[quality].shadow.live;
    const known = CHARACTER_IDS.filter((id) => pack.has(`CHAR_${id}`)), shared = new FrameInstances((known.length + 1) * CAP * 2 + CROWD_CAP * 2 + HELD_ROOM + GEAR_ROOM);
    const make = (name: string, cast: boolean, cap = CAP): InstancePool => {
      const g = pack.geometry(name), strands = name.startsWith('CHAR_player') || (crowd && !/_LOD\d$/.test(name) && hasStrands(g)); // a second draw call for the hair: only where it shows
      const p = strands ? new InstancePool(splitStrands(g), real, cap, shared) : new InstancePool(g, fine ? real[0]! : mat, cap, shared);
      p.mesh.castShadow = cast && live; p.mesh.receiveShadow = true; p.mesh.customDepthMaterial = depth; this.group.add(p.mesh); this.pools.push(p); return p;
    };
    for (const id of CHARACTER_IDS) {
      if (!known.includes(id)) { console.warn(`No model for character ${id}`); continue; }
      this.models.set(id, { scale: pack.manifest.characters.scale?.[id] ?? 1, near: make(!(id === 'player' ? fine : crowd) && pack.has(`CHAR_${id}_LOD0`) ? `CHAR_${id}_LOD0` : `CHAR_${id}`, true), far: make(`CHAR_${id}_LOD1`, false) });
    }
    this.young = pack.has(YOUNG) ? { scale: pack.manifest.characters.scale?.['player_young'] ?? 1, near: make(!fine && pack.has(`${YOUNG}_LOD0`) ? `${YOUNG}_LOD0` : YOUNG, true, 2), far: make(`${YOUNG}_LOD1`, false, 2) } : null;
    this.men = make(CROWD.man, false, CROWD_CAP); this.women = make(CROWD.woman, false, CROWD_CAP);
    this.held = new Held(pack, materials.uber([]), this.group, shared, info, table, live);
    this.gear = new Gear(pack, materials.uber([]), this.group, shared, info, table, live);
  }

  static async load(pack: AssetPack, materials: Materials, quality: Quality): Promise<PeopleRenderer | null> {
    const info = pack.manifest.characters.base;
    if (!info) { console.warn('No characters in the asset pack'); return null; }
    const data = new Uint16Array(await (await fetchOk(`${pack.base}bones.bin`)).arrayBuffer());
    const t = new THREE.DataTexture(data, info.bones * 3, info.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    t.needsUpdate = true;
    return new PeopleRenderer(pack, materials, info, t, data, quality);
  }

  /** 1 is normal; less shows simple models closer to the camera. */
  setDetail(k: number): void { this.lodAt = QUALITY[this.quality].personLod * k; this.crowdAt = QUALITY[this.quality].personCrowd * k; }

  update(view: SimView, alpha: number, dt: number, camera: THREE.PerspectiveCamera, vehicles: VehicleRenderer, contact: ContactShadows): void {
    this.frame++; this.battle = view.battle !== undefined;
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pv);
    for (const p of this.pools) p.begin();
    this.held.begin(); this.gear.begin();
    const p = view.player;
    if (p.vehicleId === null && p.visible && !this.hidePlayer) this.person(p, alpha, dt, camera, contact);
    for (const n of view.npcs) if (n.visible) this.person(n, alpha, dt, camera, contact);
    for (const v of view.vehicles) if (v.driver) this.seated(v, alpha, dt, camera, vehicles, p.vehicleId === v.id && this.hidePlayer, p.cloth);
    for (const o of view.loose) if (o.visible) this.held.loose(o, alpha);
    for (const q of this.pools) q.end();
    this.held.end(); this.gear.end();
    if (this.frame % 600 === 0) for (const [id, s] of this.states) if (this.frame - s.seen > 300) this.states.delete(id);
  }

  private person(n: NpcView, a: number, dt: number, camera: THREE.PerspectiveCamera, contact: ContactShadows): void {
    const o = n.pose;
    this.m.compose(this.v.set(lerp(o.px, o.x, a), lerp(o.py, o.y, a), lerp(o.pz, o.z, a)), this.q.setFromAxisAngle(this.up, o.pyaw + wrapAngle(o.yaw - o.pyaw) * a), this.one);
    if (this.v.distanceTo(camera.position) < CONTACT_REACH && n.anim !== 'skydive' && n.anim !== 'chute') contact.add(this.v.x, this.v.y, this.v.z, o.yaw, 0.1, 0.06, 0.42, 0.62);
    const f = isFighter(n) ? n : null;
    this.draw(n.id, n.char, n.cloth, n.anim, n.animRate, dt, camera, n.carrying, f, f ? aimOf(f, a) : 0);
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

  private draw(id: number, char: CharacterId, cloth: number, anim: AnimId, rate: number, dt: number, camera: THREE.PerspectiveCamera, carrying: CarryId | null = null, fighter: FighterView | null = null, aim = 0): void {
    const young = isYoung(char, this.battle) ? this.young : null, model = young ?? this.models.get(char);
    if (!model) return;
    const state = this.advance(id, variant(anim, char, id, carrying !== null || fighter !== null), rate, dt);
    this.sphere.center.setFromMatrixPosition(this.m); this.sphere.center.y += 0.9; this.sphere.radius = 1.6;
    if (!this.frustum.intersectsSphere(this.sphere)) return;
    const d = this.sphere.center.distanceTo(camera.position), crowd = d > this.crowdAt && char !== 'player', woman = isWoman(char);
    const pool = crowd ? (woman ? this.women : this.men) : d > this.lodAt ? model.far : model.near;
    if (pool.count >= pool.capacity) return;
    this.m.scale(this.v.setScalar(model.scale * (char === 'player' ? 1 : 1 + HEIGHT * (((Math.abs(id) * 7) % 13) / 6 - 1))));
    const clip = this.info.clips[state.clip]!, f = state.time * clip.fps, i = Math.min(Math.floor(f), clip.frames - 1), j = Math.min(i + 1, clip.frames - 1), fading = state.fade > 0;
    const rowA = fading ? state.prevRow : clip.row + i, rowB = clip.row + (fading ? i : j), mix = fading ? 1 - state.fade / FADE : f - i, set = woman ? CLOTH_W : CLOTH;
    const tint = young && cloth === 0 ? YOUNG_SUIT : char === 'player' ? OUTFIT[cloth] ?? OUTFIT[0]! : (crowd ? CROWD_CLOTH[char] : undefined) ?? set[Math.abs(cloth) % set.length]!;
    pool.push(this.m.elements, 0, cloth, pool === model.near && this.faces ? this.faces.code(id, d) : 0, tint, lightOn(this.env, this.sphere.center.x, this.sphere.center.z)); pool.pose(rowA, rowB, mix, aim);
    if (fighter) this.equip(fighter, anim, rowA, rowB, mix, aim, d);
    if (carrying && !crowd) this.held.add(carrying, this.m, rowA, rowB, mix);
  }

  private equip(f: FighterView, anim: AnimId, rowA: number, rowB: number, mix: number, aim: number, metres: number): void {
    this.gear.add(f, this.m, rowA, rowB, mix, aim, metres, this.lodAt);
    if (f.gun !== 'bat' || metres > this.crowdAt * 2) return;
    if (anim === 'swing' || anim === 'bat_wait') this.held.add('bat', this.m, rowA, rowB, mix);
    else this.held.bat1(this.gear.batInHand(this.seat, rowA, rowB, mix), this.m);
  }

  private advance(id: number, anim: ClipId, rate: number, dt: number): AnimState {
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

const isFighter = (n: NpcView): n is FighterView => 'chute' in n;
/** Only a raised weapon follows the aim; a lowered one stays in its pose. */
const MAX_AIM = 1.1;
function aimOf(f: FighterView, a: number): number {
  if (!(GUN_IDS as readonly (string | null)[]).includes(f.gun) || !(f.anim.startsWith('gun_aim') || f.anim.startsWith('gun_crouch'))) return 0;
  return Math.max(-MAX_AIM, Math.min(MAX_AIM, lerp(f.pose.ppitch, f.pose.pitch, a)));
}
