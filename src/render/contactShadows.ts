import * as THREE from 'three';
import type { FrameInstances } from './frameInstances';
import { InstancePool } from './instancePool';

export const CONTACT_ROOM = 420;
/** Metres: contact shadows fade out between these distances. */
const FADE_FROM = 38, FADE_TO = 60;
const LIFT = 0.05;

/**
 * Soft darkening where things touch the ground. The sun's shadow map cannot show it, and on the low level it is
 * the only shadow there is. All of it is one instanced draw call.
 */
export class ContactShadows {
  readonly mesh: THREE.InstancedMesh;
  private readonly pool: InstancePool;
  private readonly m = new Float32Array(16); private still = 0;

  constructor(shared: FrameInstances) {
    this.pool = new InstancePool(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material(), CONTACT_ROOM, shared);
    this.mesh = this.pool.mesh;
    this.mesh.renderOrder = 4; // under lamp light and headlight beams
  }

  begin(): void { this.pool.begin(); }
  /** Call after the things that never move, and before those that do. */
  keep(): void { this.still = this.pool.count; }
  /** Instead of begin(): starts with what was kept. */
  again(): void { this.pool.count = this.still; }
  end(): void { this.pool.end(); }

  /** A box footprint of half sizes hw and hd around x, z, with a soft border of `soft` metres outside it. */
  add(x: number, y: number, z: number, yaw: number, hw: number, hd: number, soft: number, strength: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), w = hw + soft, d = hd + soft, m = this.m;
    m[0] = c * w; m[1] = 0; m[2] = -s * w; m[3] = 0;
    m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
    m[8] = s * d; m[9] = 0; m[10] = c * d; m[11] = 0;
    m[12] = x; m[13] = y + LIFT; m[14] = z; m[15] = 1;
    this.pool.push(m, 0, hw, hd, soft, strength);
  }

  static readonly reach = FADE_TO;
}

function material(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aInst; varying vec2 vP; flat varying vec4 vI; varying float vFade;
      void main() {
        vI = aInst; vP = position.xz * (aInst.xy + aInst.z);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vFade = smoothstep(${FADE_TO.toFixed(1)}, ${FADE_FROM.toFixed(1)}, -mv.z);
        gl_Position = projectionMatrix * mv; gl_Position.z -= .00026 * gl_Position.w;
      }`,
    fragmentShader: `varying vec2 vP; flat varying vec4 vI; varying float vFade;
      void main() {
        float d = length(max(abs(vP) - vI.xy, 0.)) / vI.z, k = max(0., 1. - d);
        gl_FragColor = vec4(.03, .022, .015, k * k * vI.w * vFade);
      }`,
  });
}
