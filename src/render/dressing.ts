import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY } from '../data/quality';
import { coneMaterial, lampCone } from './lightCones';
import type { EnvUniforms } from './materials';

const TILE = 256;

/** Sagging power lines between utility poles, in distance-culled tiles. */
export function createWires(json: CityJson): THREE.Group {
  const tiles = new Map<string, number[]>(), group = new THREE.Group();
  for (const chain of json.wires) for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1]!, b = chain[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const key = `${Math.floor(a[0] / TILE)},${Math.floor(a[1] / TILE)}`, out = tiles.get(key) ?? []; tiles.set(key, out);
    for (const o of [-0.9, 0, 0.9]) {
      const sag = Math.min(1.1, l * 0.022) * (1 + o * 0.12), pt = (t: number): number[] => [a[0] + dx * t + nx * o, 7.6 - 4 * sag * t * (1 - t), -(a[1] + dy * t + ny * o)];
      for (let k = 0; k < 5; k++) out.push(...pt(k / 5), ...pt((k + 1) / 5));
    }
  }
  const material = new THREE.LineBasicMaterial({ color: 0x1b1917 });
  for (const pos of tiles.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    const line = new THREE.LineSegments(g, material); line.matrixAutoUpdate = false; group.add(line);
  }
  return group;
}

export function cullByDistance(group: THREE.Group, at: THREE.Vector3, reach: number): void {
  for (const c of group.children) { const s = (c as THREE.LineSegments).geometry.boundingSphere!; c.visible = s.center.distanceTo(at) - s.radius < reach; }
}

/** Fake light: additive pools on the ground under street lamps. */
export class LightPools {
  readonly mesh: THREE.InstancedMesh; readonly cones: THREE.InstancedMesh;
  private readonly lamps: Float32Array;
  private readonly at = new THREE.Vector2(1e9, 0);
  private readonly cap: number;

  constructor(json: CityJson, private readonly env: EnvUniforms, quality: Quality) {
    const rows = json.instances.PROP_StreetLight ?? [];
    this.lamps = new Float32Array(rows.length * 2);
    rows.forEach((r, i) => { const yaw = degToYaw(r[2]); this.lamps[i * 2] = r[0] + Math.sin(yaw) * 1.8; this.lamps[i * 2 + 1] = -r[1] + Math.cos(yaw) * 1.8; });
    this.cap = QUALITY[quality].lamps;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), poolMaterial(env), this.cap);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.cones = new THREE.InstancedMesh(lampCone(), coneMaterial(env, true), this.cap); this.cones.frustumCulled = false; this.cones.renderOrder = 7;
  }

  update(x: number, z: number): void {
    this.mesh.visible = this.env.uNight.value > 0.05 && this.env.uPower.value > 0.05; this.cones.visible = this.mesh.visible;
    if (!this.mesh.visible || Math.hypot(x - this.at.x, z - this.at.y) < 8) return;
    this.at.set(x, z);
    let n = 0;
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.lamps.length && n < this.cap; i += 2) { const px = this.lamps[i]!, pz = this.lamps[i + 1]!; if (Math.hypot(px - x, pz - z) < 170) { this.mesh.setMatrixAt(n, m.makeTranslation(px, 0.09, pz)); this.cones.setMatrixAt(n++, m.makeTranslation(px, 0, pz)); } }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
    this.cones.count = n; this.cones.instanceMatrix.needsUpdate = true;
  }
}

/** Shared by lamps and headlights: a soft additive glow on the road. */
export function poolMaterial(env: EnvUniforms, beam = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uNight: env.uNight, uPower: beam ? { value: 1 } : env.uPower },
    vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); gl_Position.z -= .0003 * gl_Position.w; }',
    fragmentShader: beam
      ? 'varying vec2 vU; uniform float uNight; void main() { float d = 1. - (vU.y * .5 + .5); float w = .22 + d * .8; float a = smoothstep(w, 0., abs(vU.x)) * smoothstep(1., .05, d) * smoothstep(0., .08, d); gl_FragColor = vec4(vec3(1., .9, .7) * a * .7 * uNight, 1.); }'
      : 'varying vec2 vU; uniform float uNight, uPower; void main() { float a = max(0., 1. - length(vU)); gl_FragColor = vec4(vec3(1., .7, .38) * a * a * .5 * uNight * uPower, 1.); }',
  });
}
