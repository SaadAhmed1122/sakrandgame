import * as THREE from 'three';
import type { Quality } from '../core/contracts';
import { QUALITY, SHADOW_LAYER } from '../data/quality';
import type { Look } from './palette';

const DISTANCE = 260;

/** One directional light that is the sun by day and the moon by night, plus sky light from above and warm bounce from the ground. */
export class Lights {
  readonly key = new THREE.DirectionalLight(0xffffff, 3);
  readonly fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.8);
  private readonly spec: { size: number; width: number; bias: number } | null;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private static readonly Y = new THREE.Vector3(0, 1, 0);

  constructor(quality: Quality) {
    this.spec = QUALITY[quality].shadow;
    this.key.castShadow = this.spec !== null;
    if (this.spec) {
      const { shadow } = this.key, half = this.spec.width / 2;
      shadow.mapSize.set(this.spec.size, this.spec.size);
      const cam = shadow.camera;
      cam.left = cam.bottom = -half; cam.right = cam.top = half;
      cam.near = 20; cam.far = DISTANCE + 220;
      shadow.bias = -0.0003;
      shadow.normalBias = this.spec.bias;
      cam.layers.enable(SHADOW_LAYER);
      shadow.intensity = 0.94;
    }
  }

  addTo(scene: THREE.Scene): void { scene.add(this.key, this.key.target, this.fill); }

  /** `dir` points to the light. The shadow box sits ahead of the camera and moves in whole texels, so edges do not swim. */
  update(look: Look, dir: THREE.Vector3, camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }): void {
    this.key.color.setRGB(look.sun[0]!, look.sun[1]!, look.sun[2]!);
    this.key.intensity = look.power;
    this.fill.color.setRGB(look.hemiSky[0]!, look.hemiSky[1]!, look.hemiSky[2]!);
    this.fill.groundColor.setRGB(look.hemiGround[0]!, look.hemiGround[1]!, look.hemiGround[2]!);
    this.fill.intensity = look.hemi;
    camera.getWorldDirection(this.at);
    const ahead = this.spec ? this.spec.width * 0.3 : 0, flat = Math.hypot(this.at.x, this.at.z) || 1;
    this.at.set(focus.x + (this.at.x / flat) * ahead, focus.y, focus.z + (this.at.z / flat) * ahead);
    if (this.spec) this.snap(dir, this.spec.width / this.spec.size);
    this.key.target.position.copy(this.at);
    this.key.position.copy(this.at).addScaledVector(dir, DISTANCE);
    this.key.target.updateMatrixWorld();
    this.key.updateMatrixWorld();
  }

  private snap(dir: THREE.Vector3, texel: number): void {
    this.right.crossVectors(Lights.Y, dir).normalize();
    this.up.crossVectors(dir, this.right);
    const r = this.at.dot(this.right), u = this.at.dot(this.up);
    this.at.addScaledVector(this.right, Math.round(r / texel) * texel - r).addScaledVector(this.up, Math.round(u / texel) * texel - u);
  }
}
