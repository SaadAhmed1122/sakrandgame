import * as THREE from 'three';
import type { CarryId, LooseView } from '../core/contracts';
import { lerp } from '../core/contracts';
import type { AssetPack, CharacterEntry } from './assetPack';
import type { FrameInstances } from './frameInstances';
import { InstancePool } from './instancePool';

const MODEL: Record<CarryId | LooseView['kind'], string> = { sack: 'PROP_HeadSack', bag: 'PROP_ShoppingBag', tray: 'PROP_TeaTray', bat: 'PROP_CricketBat', ball: 'PROP_TapeBall', wicket: 'PROP_BrickWicket' };
const CAP = 16;
export const HELD_ROOM = CAP * Object.keys(MODEL).length;
/** Inside of the left hand and top of the head of the resting skeleton, scripts/blender/characters/rig.py. The right hand mirrors the left. */
const PALM = [0.476, 0.866, 0.022] as const, CROWN = [0, 1.765, -0.012] as const;
/** How far the bat's handle reaches past the upper hand. */
const HANDLE = 0.05;

/** Draws what people carry and what lies about. Finds the hands in the same bone table that the graphics card uses. */
export class Held {
  private readonly pools = {} as Record<CarryId | LooseView['kind'], InstancePool>;
  private readonly left: number; private readonly right: number; private readonly head: number;
  private readonly m = new THREE.Matrix4(); private readonly basis = new THREE.Matrix4();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly x = new THREE.Vector3(); private readonly y = new THREE.Vector3(); private readonly z = new THREE.Vector3();

  constructor(pack: AssetPack, material: THREE.Material, group: THREE.Group, shared: FrameInstances, private readonly info: CharacterEntry, private readonly bones: Uint16Array, shadows: boolean) {
    for (const [id, name] of Object.entries(MODEL) as [CarryId, string][]) {
      const p = new InstancePool(pack.geometry(name), material, CAP, shared);
      p.mesh.castShadow = shadows; p.mesh.receiveShadow = true; group.add(p.mesh); this.pools[id] = p;
    }
    const bone = (n: string): number => { const i = info.boneNames.indexOf(n); if (i < 0) throw new Error(`No bone ${n}`); return i; };
    this.left = bone('Hand_L'); this.right = bone('Hand_R'); this.head = bone('Head');
  }

  begin(): void { for (const k in this.pools) this.pools[k as CarryId].begin(); }
  end(): void { for (const k in this.pools) this.pools[k as CarryId].end(); }

  /** `person` is the matrix of the whole figure; the rows and their mix say which pose it shows. */
  add(kind: CarryId, person: THREE.Matrix4, rowA: number, rowB: number, mix: number): void {
    const m = this.m.identity();
    if (kind === 'sack') m.setPosition(this.point(this.a, this.head, CROWN, 1, rowA, rowB, mix));
    else if (kind === 'bag') m.setPosition(this.point(this.a, this.right, PALM, -1, rowA, rowB, mix));
    else {
      this.point(this.a, this.left, PALM, 1, rowA, rowB, mix); this.point(this.b, this.right, PALM, -1, rowA, rowB, mix);
      if (kind === 'tray') m.setPosition(this.a.add(this.b).multiplyScalar(0.5));
      else this.bat(m);
    }
    this.pools[kind].push(m.premultiply(person).elements, 0, 0, 0, 0, 0);
  }

  /** A bat in one hand; the matrix is in the space of the person. */
  bat1(local: THREE.Matrix4, person: THREE.Matrix4): void { this.pools.bat.push(local.premultiply(person).elements, 0, 0, 0, 0, 0); }

  loose(o: LooseView, alpha: number): void {
    const p = o.pose;
    this.m.makeRotationY(p.yaw).setPosition(lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), lerp(p.pz, p.z, alpha));
    this.pools[o.kind].push(this.m.elements, 0, 0, 0, 0, 0);
  }

  /** The handle runs from the left hand through the right one; the face of the blade looks forward. */
  private bat(m: THREE.Matrix4): void {
    const down = this.b.sub(this.a).normalize();
    this.y.copy(down).negate();
    this.x.set(this.y.y, -this.y.x, 0);
    if (this.x.lengthSq() < 1e-4) this.x.set(1, 0, 0);
    this.x.normalize(); this.z.crossVectors(this.x, this.y);
    this.basis.makeBasis(this.x, this.y, this.z);
    m.copy(this.basis).setPosition(this.a.addScaledVector(down, -HANDLE));
  }

  /** A point of the resting body after the bone has moved it. */
  private point(out: THREE.Vector3, bone: number, at: readonly [number, number, number], side: number, rowA: number, rowB: number, mix: number): THREE.Vector3 {
    return out.set(this.coord(bone, 0, at, side, rowA, rowB, mix), this.coord(bone, 1, at, side, rowA, rowB, mix), this.coord(bone, 2, at, side, rowA, rowB, mix));
  }

  private coord(bone: number, axis: number, at: readonly [number, number, number], side: number, rowA: number, rowB: number, mix: number): number {
    const o = (bone * 3 + axis) * 4, w = this.info.bones * 12;
    return this.row(rowA * w + o, at, side) * (1 - mix) + this.row(rowB * w + o, at, side) * mix;
  }

  private row(o: number, at: readonly [number, number, number], side: number): number {
    const h = THREE.DataUtils.fromHalfFloat, t = this.bones;
    return h(t[o]!) * at[0] * side + h(t[o + 1]!) * at[1] + h(t[o + 2]!) * at[2] + h(t[o + 3]!);
  }
}
