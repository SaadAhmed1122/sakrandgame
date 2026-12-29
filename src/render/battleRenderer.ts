import * as THREE from 'three';
import type { CrateView, ThrowId } from '../core/battle';
import type { Pose, Quality, SimView } from '../core/contracts';
import { lerp, wrapAngle } from '../core/contracts';
import type { AssetPack } from './assetPack';
import { ContactShadows } from './contactShadows';
import { FrameInstances } from './frameInstances';
import { InstancePool } from './instancePool';
import { LootMesh } from './lootMesh';
import type { Materials } from './materials';

const BOXES = 48, FEW = 8, BOX_NEAR = 22, BOX_REACH = 160, LOOT_SHADOW = 16;
const NAMES = ['FALLEN_box', 'FALLEN_box_LOD1', 'SUPPLY_crate', 'SUPPLY_crate_LOD1', 'SUPPLY_chute', 'PLANE', 'PLANE_LOD1', 'ARM_frag', 'ARM_smoke', 'ARM_stun'] as const;
type Name = (typeof NAMES)[number];
const cap = (n: Name): number => (n.startsWith('FALLEN') ? BOXES : FEW);

/** Things that exist only in a battle: loot, boxes, aeroplanes and grenades in the air. */
export class BattleRenderer {
  readonly group = new THREE.Group();
  private readonly loot: LootMesh; private readonly pools = {} as Record<Name, InstancePool>;
  private readonly m = new THREE.Matrix4(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(pack: AssetPack, materials: Materials, quality: Quality) {
    this.loot = new LootMesh(pack, materials, quality);
    const shared = new FrameInstances(NAMES.reduce((n, k) => n + cap(k), 0)), mat = materials.uber([]);
    for (const k of NAMES) { const p = new InstancePool(pack.geometry(k), mat, cap(k), shared); p.mesh.receiveShadow = true; this.pools[k] = p; this.group.add(p.mesh); }
    this.group.add(this.loot.mesh); this.group.visible = false;
  }

  update(view: SimView, alpha: number, camera: THREE.Vector3, contact: ContactShadows): void {
    const b = view.battle;
    if (!b) { this.hide(); return; }
    this.group.visible = true;
    this.loot.update(b.loot, b.crates, camera.x, camera.z);
    for (const k of NAMES) this.pools[k].begin();
    for (const c of b.crates) {
      const d = Math.hypot(c.pose.x - camera.x, c.pose.z - camera.z), supply = c.kind === 'supply';
      if (d > (supply ? BOX_REACH * 5 : BOX_REACH) || (!supply && d < BOX_NEAR * 2 && leaving(c, view))) continue;
      if (d < ContactShadows.reach && (c.landed || !supply)) contact.add(c.pose.x, c.pose.y, c.pose.z, c.pose.yaw, supply ? 0.75 : 0.32, supply ? 0.75 : 0.24, supply ? 0.5 : 0.25, 0.75);
      this.add(supply ? (d < BOX_NEAR * 2 ? 'SUPPLY_crate' : 'SUPPLY_crate_LOD1') : d < BOX_NEAR ? 'FALLEN_box' : 'FALLEN_box_LOD1', c.pose, alpha);
      if (supply && !c.landed) this.add('SUPPLY_chute', c.pose, alpha);
    }
    for (const l of b.loot) if (Math.hypot(l.x - camera.x, l.z - camera.z) < LOOT_SHADOW) contact.add(l.x, l.y, l.z, l.yaw, 0.08, 0.08, 0.3, 0.6);
    for (const p of b.planes) this.add(Math.hypot(p.pose.x - camera.x, p.pose.y - camera.y, p.pose.z - camera.z) < 180 ? 'PLANE' : 'PLANE_LOD1', p.pose, alpha);
    for (const t of b.thrown) this.add(`ARM_${t.kind satisfies ThrowId}`, t.pose, alpha);
    for (const k of NAMES) this.pools[k].end();
  }

  hide(): void { if (this.group.visible) { this.group.visible = false; this.loot.hide(); } }
  dispose(): void { this.loot.dispose(); for (const k of NAMES) this.pools[k].dispose(); }

  private add(k: Name, p: Pose, a: number): void {
    this.e.set(-lerp(p.ppitch, p.pitch, a), p.pyaw + wrapAngle(p.yaw - p.pyaw) * a, lerp(p.proll, p.roll, a));
    this.m.makeRotationFromEuler(this.e).setPosition(lerp(p.px, p.x, a), lerp(p.py, p.y, a), lerp(p.pz, p.z, a));
    this.pools[k].push(this.m.elements, 0, 0, 0, 0, 0);
  }
}

/** Whoever is out sinks down first; the box stands there only when the body is gone. */
function leaving(c: CrateView, view: SimView): boolean {
  for (const f of view.fighters ?? []) if (f.anim === 'out' && f.visible && Math.hypot(f.pose.x - c.pose.x, f.pose.z - c.pose.z) < 0.8) return true;
  return false;
}
