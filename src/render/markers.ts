import * as THREE from 'three';
import type { MarkerKind, MarkerView } from '../core/contracts';
import type { AssetPack } from './assetPack';
import type { Materials } from './materials';

const COLOR: Record<MarkerKind, number> = { objective: 0xffc23d, mission: 0xe5484d, shop: 0x4fb477, activity: 0x3f8fd6, pickup: 0xffc23d, waypoint: 0xb06be0, property: 0x7fd0c4, checkpoint: 0xffc23d };

/** Glowing rings on the ground and floating props for things to collect. */
export class MarkerRenderer {
  readonly group = new THREE.Group();
  private readonly rings = new Map<string, THREE.Mesh>();
  private readonly props = new Map<string, THREE.Mesh>();
  private readonly geo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0);
  private readonly mats = new Map<MarkerKind, THREE.ShaderMaterial>();
  private readonly solid: THREE.Material;

  constructor(private readonly pack: AssetPack, materials: Materials) { this.solid = materials.uber([]); }

  update(markers: readonly MarkerView[], time: number, x: number, z: number): void {
    const seen = new Set<string>();
    for (const m of markers) {
      if (Math.hypot(m.x - x, m.z - z) > 260) continue;
      seen.add(m.id);
      if (m.prop) this.prop(m, time);
      if (!m.prop || m.kind !== 'pickup') this.ring(m, time);
    }
    this.sweep(this.rings, seen); this.sweep(this.props, seen);
  }

  clear(): void { this.sweep(this.rings, new Set()); this.sweep(this.props, new Set()); }

  private ring(m: MarkerView, time: number): void {
    let r = this.rings.get(m.id);
    if (!r) { r = new THREE.Mesh(this.geo, this.material(m.kind)); r.renderOrder = 8; this.rings.set(m.id, r); this.group.add(r); }
    const s = Math.max(0.6, m.radius) * (1 + Math.sin(time * 2.6) * 0.03);
    r.material = this.material(m.kind); r.position.set(m.x, m.y + 0.03, m.z); r.scale.set(s, m.kind === 'checkpoint' ? 5 : Math.min(2.2, 0.7 + m.radius * 0.25), s);
    this.material(m.kind).uniforms.uTime!.value = time;
  }

  private prop(m: MarkerView, time: number): void {
    let p = this.props.get(m.id);
    if (!p) {
      const name = this.pack.has(m.prop!) ? m.prop! : this.pack.has('PROP_Parcel') ? 'PROP_Parcel' : null;
      if (!name) return;
      const g = this.pack.geometry(name).clone();
      g.setAttribute('aInst', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 4), 4));
      p = new THREE.Mesh(g, this.solid); p.castShadow = true; this.props.set(m.id, p); this.group.add(p);
    }
    const lift = m.kind === 'pickup' ? 0.25 + Math.sin(time * 2) * 0.08 : 0;
    p.position.set(m.x, m.y + lift, m.z); p.rotation.y = m.kind === 'pickup' ? time * 1.2 : 0;
  }

  private sweep(map: Map<string, THREE.Mesh>, keep: Set<string>): void {
    for (const [id, mesh] of map) if (!keep.has(id)) { this.group.remove(mesh); if (mesh.geometry !== this.geo) mesh.geometry.dispose(); map.delete(id); }
  }

  private material(kind: MarkerKind): THREE.ShaderMaterial {
    let m = this.mats.get(kind);
    if (!m) {
      m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(COLOR[kind]) }, uTime: { value: 0 } },
        vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 vU; uniform vec3 uColor; uniform float uTime; void main() { float a = pow(1. - vU.y, 2.2) * .62 + smoothstep(.06, .0, vU.y) * .5; a *= .85 + .15 * sin(vU.x * 50. + uTime * 2.); gl_FragColor = vec4(uColor * 1.2, a); }',
      });
      this.mats.set(kind, m);
    }
    return m;
  }
}
