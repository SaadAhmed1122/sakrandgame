import * as THREE from 'three';
import { GUN_IDS, THROW_IDS, type FighterView, type GunId, type ThrowId } from '../core/battle';
import type { AssetPack, CharacterEntry } from './assetPack';
import type { FrameInstances } from './frameInstances';
import { InstancePool } from './instancePool';

const NEAR = 16, FAR = 40, WEAR_KINDS = 3;
/** Guns, throwables, the three things to wear and parachutes. */
export const GEAR_ROOM = (GUN_IDS.length + WEAR_KINDS) * (NEAR + FAR) + THROW_IDS.length * NEAR + FAR;
/** Metres from which a weapon or a helmet is too small to see. */
const GUN_REACH = 110, WEAR_REACH = 55;
/** Olive, indigo and madder red: the level of armour can be told from afar. */
const LEVEL = [0, 0x8b9566, 0x5c7ea6, 0xb0444a] as const;
/** The weapon in the space of the resting right hand; from scripts/blender/characters/battle_sheet.py. */
const GRIP = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.8277, -0.561, 0.0132), new THREE.Vector3(0.005, 0.0309, 0.9995), new THREE.Vector3(-0.5611, -0.8273, 0.0284)).setPosition(-0.4578, 0.8537, 0.0223);
const PALM = new THREE.Matrix4().makeTranslation(-0.476, 0.866, 0.022);
const BAT = new THREE.Matrix4().makeRotationX(-0.95);
const WEAR = { helmet: ['WEAR_helmet', 'Head', 1.545, -0.012], vest: ['WEAR_vest', 'Chest', 1.22, -0.01], pack: ['WEAR_pack', 'Chest', 1.22, -0.01] } as const;
/** Same point as in the shader. */
const PIVOT = new THREE.Vector3(0, 1.22, -0.01);

interface Pair { near: InstancePool; far: InstancePool }
interface Worn extends Pair { bone: number; at: THREE.Matrix4 }

/** Weapons in the hands and armour on the body of fighters. Reads the bones from the table that the graphics card uses. */
export class Gear {
  private readonly guns = {} as Record<GunId, Pair>; private readonly throwables = {} as Record<ThrowId, InstancePool>;
  private readonly worn = {} as Record<keyof typeof WEAR, Worn>; private readonly chutes: InstancePool; private readonly all: InstancePool[] = [];
  private readonly hand: number; private readonly chest: number;
  private readonly m = new THREE.Matrix4(); private readonly bone = new THREE.Matrix4(); private readonly bend = new THREE.Matrix4(); private readonly p = new THREE.Vector3();

  constructor(pack: AssetPack, material: THREE.Material, group: THREE.Group, shared: FrameInstances, private readonly info: CharacterEntry, private readonly bones: Uint16Array, shadows: boolean) {
    const make = (name: string, cap: number, cast: boolean): InstancePool => {
      const p = new InstancePool(pack.geometry(name), material, cap, shared);
      p.mesh.castShadow = cast && shadows; p.mesh.receiveShadow = true; group.add(p.mesh); this.all.push(p); return p;
    };
    const pair = (name: string): Pair => ({ near: make(name, NEAR, true), far: make(`${name}_LOD1`, FAR, false) });
    for (const id of GUN_IDS) this.guns[id] = pair(`ARM_${id}`);
    for (const id of THROW_IDS) this.throwables[id] = make(`ARM_${id}`, NEAR, false);
    for (const k of Object.keys(WEAR) as (keyof typeof WEAR)[]) { const [name, b, y, z] = WEAR[k]; this.worn[k] = { ...pair(name), bone: this.index(b), at: new THREE.Matrix4().makeTranslation(0, y, z) }; }
    this.chutes = make('PERSON_chute', FAR, true);
    this.hand = this.index('Hand_R'); this.chest = this.index('Chest');
  }

  begin(): void { for (const p of this.all) p.begin(); }
  end(): void { for (const p of this.all) p.end(); }

  /** `person` is the matrix of the figure; the rows and their mix say which pose it shows, `angle` how far it aims up. */
  add(f: FighterView, person: THREE.Matrix4, rowA: number, rowB: number, mix: number, angle: number, metres: number, lodAt: number): void {
    if (f.chute) this.chutes.push(person.elements, 0, 0, 0, 0, 0);
    const far = metres > lodAt;
    this.lean(rowB, angle);
    if (metres < GUN_REACH && f.gun && f.gun !== 'bat') this.weapon(f.gun, far, person, rowA, rowB, mix);
    if (metres > WEAR_REACH) return;
    if (f.helmet) this.wear(this.worn.helmet, far, LEVEL[f.helmet], person, rowA, rowB, mix);
    if (f.vest) this.wear(this.worn.vest, far, LEVEL[f.vest], person, rowA, rowB, mix);
    if (f.pack) this.wear(this.worn.pack, far, LEVEL[f.pack], person, rowA, rowB, mix);
  }

  /** A bat carried in one hand while walking: the matrix goes to Held, which owns the model. */
  batInHand(out: THREE.Matrix4, rowA: number, rowB: number, mix: number): THREE.Matrix4 {
    this.p.set(-0.476, 0.866, 0.022).applyMatrix4(this.read(this.hand, rowA, rowB, mix));
    return out.copy(BAT).setPosition(this.p);
  }

  private weapon(id: GunId | ThrowId, far: boolean, person: THREE.Matrix4, rowA: number, rowB: number, mix: number): void {
    const gun = (GUN_IDS as readonly string[]).includes(id);
    if (!gun && far) return;
    this.m.copy(person).multiply(this.bend).multiply(this.read(this.hand, rowA, rowB, mix)).multiply(gun ? GRIP : PALM);
    const pool = gun ? this.guns[id as GunId][far ? 'far' : 'near'] : this.throwables[id as ThrowId];
    pool.push(this.m.elements, 0, 0, 0, 0, 0);
  }

  private wear(w: Worn, far: boolean, tint: number, person: THREE.Matrix4, rowA: number, rowB: number, mix: number): void {
    this.m.copy(person).multiply(this.bend).multiply(this.read(w.bone, rowA, rowB, mix)).multiply(w.at);
    (far ? w.far : w.near).push(this.m.elements, 0, 0, 0, tint, 0);
  }

  /** The turn that the shader gives to everything above the chest. */
  private lean(row: number, angle: number): void {
    this.bend.identity();
    if (angle === 0) return;
    const { y, z } = this.p.copy(PIVOT).applyMatrix4(this.read(this.chest, row, row, 0)), c = Math.cos(angle), s = Math.sin(angle);
    this.bend.makeRotationX(-angle).setPosition(0, y - y * c - z * s, z + y * s - z * c);
  }

  private read(bone: number, rowA: number, rowB: number, mix: number): THREE.Matrix4 {
    const w = this.info.bones * 12, a = rowA * w + bone * 12, b = rowB * w + bone * 12, e = this.bone.elements, h = THREE.DataUtils.fromHalfFloat, t = this.bones;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const k = r * 4 + c; e[c * 4 + r] = h(t[a + k]!) * (1 - mix) + h(t[b + k]!) * mix; }
    e[3] = e[7] = e[11] = 0; e[15] = 1;
    return this.bone;
  }

  private index(name: string): number { const i = this.info.boneNames.indexOf(name); if (i < 0) throw new Error(`No bone ${name}`); return i; }
}
