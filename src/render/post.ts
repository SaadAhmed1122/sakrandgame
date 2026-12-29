import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { QualityProfile } from '../data/quality';
import * as P from './postShaders';

/** What the effects need to know about this moment. */
export interface Moment { sun: THREE.Vector3; night: number; haze: number; /** The player accepts blur and this is a moment for it. */ motion: boolean }
type Uniforms = Record<string, THREE.IUniform>;

/** Seconds the shutter is open, metres per second from which driving smears, and speeds that can only be a cut. */
const SHUTTER = 0.0085, FAST = 8, CUT = 90, STILL = 0.0015;

/**
 * Glow, sun rays and motion blur. The scene is drawn to the screen as always and copied from there, so edges stay smooth,
 * colours stay the same, and without these effects nothing is paid for them.
 */
export class Post {
  private frame: THREE.FramebufferTexture | null = null;
  private readonly glow: THREE.WebGLRenderTarget[]; private readonly rays: THREE.WebGLRenderTarget | null;
  private readonly quad = new FullScreenQuad(); private readonly size = new THREE.Vector2(); private readonly had = new THREE.Vector2();
  private readonly bright = pass(P.BRIGHT, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2() }, uFrom: { value: 0.9 }, uAspect: { value: 1 }, uRays: { value: 0 } });
  private readonly down = pass(P.DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly up = pass(P.UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, THREE.OneFactor, THREE.OneFactor);
  private readonly ray = pass(P.RAYS, { tMap: { value: null }, uSun: this.bright.uniforms.uSun! });
  private readonly mix: Uniforms = { tGlow: { value: null }, tRays: { value: null }, uGlow: { value: 0 }, uRays: { value: 0 }, uRayColor: { value: new THREE.Color(1, 0.86, 0.62) } };
  private readonly add = pass(P.ADD, this.mix, THREE.OneMinusDstColorFactor, THREE.OneFactor);
  private readonly motion = pass(P.MOTION, { ...this.mix, tMap: { value: null }, uBack: { value: new THREE.Matrix4() }, uHeading: { value: new THREE.Vector2(0.5, 0.5) }, uShutter: { value: 0 }, uSpeed: { value: 0 } });
  private readonly last = new THREE.Matrix4(); private readonly now = new THREE.Matrix4(); private readonly was = new THREE.Vector3(); private readonly v = new THREE.Vector3(); private seen = false;

  constructor(private readonly o: QualityProfile['screen']) {
    const target = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.glow = Array.from({ length: o.bloom }, target); this.rays = o.rays ? target() : null;
    this.mix.tGlow!.value = this.glow[0]!.texture; this.mix.tRays!.value = this.rays?.texture ?? null;
  }

  /** Forgets the last frame, so that a pause or a change of place leaves no smear. */
  skip(): void { this.seen = false; }

  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, m: Moment, dt: number): void {
    const frame = this.resize(renderer), clear = renderer.autoClear, moving = this.move(camera, dt) && m.motion && this.o.motion;
    renderer.copyFramebufferToTexture(frame);
    this.light(camera, m);
    renderer.autoClear = false;
    this.spread(renderer, frame);
    if (moving) this.motion.uniforms.tMap!.value = frame;
    this.draw(renderer, moving ? this.motion : this.add, null);
    renderer.autoClear = clear;
  }

  dispose(): void {
    this.frame?.dispose(); this.rays?.dispose(); this.quad.dispose();
    for (const t of this.glow) t.dispose();
    for (const p of [this.bright, this.down, this.up, this.ray, this.add, this.motion]) p.dispose();
  }

  private resize(renderer: THREE.WebGLRenderer): THREE.FramebufferTexture {
    const s = renderer.getDrawingBufferSize(this.size);
    if (this.frame && s.equals(this.had)) return this.frame;
    this.had.copy(s); this.frame?.dispose();
    const f = this.frame = new THREE.FramebufferTexture(s.x, s.y); f.minFilter = f.magFilter = THREE.LinearFilter;
    this.glow.forEach((t, i) => t.setSize(Math.max(2, s.x >> (i + 2)), Math.max(2, s.y >> (i + 2))));
    this.rays?.setSize(Math.max(2, s.x >> 3), Math.max(2, s.y >> 3));
    this.bright.uniforms.uAspect!.value = s.x / s.y;
    return f;
  }

  /** How strong each effect is now: glow belongs to the night, rays to low sun and dusty air. */
  private light(camera: THREE.PerspectiveCamera, m: Moment): void {
    const v = this.v.setFromMatrixPosition(camera.matrixWorld).addScaledVector(m.sun, 1000).project(camera), ahead = v.z < 1 ? 1 : 0;
    const off = Math.max(Math.abs(v.x), Math.abs(v.y)), low = 1 - Math.min(1, Math.max(0, m.sun.y) / 0.75), up = Math.min(1, Math.max(0, m.sun.y + 0.02) * 12);
    (this.bright.uniforms.uSun!.value as THREE.Vector2).set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    const rays = this.rays ? ahead * up * Math.max(0, 1 - Math.max(0, off - 0.9) * 1.6) * (0.16 + 0.5 * low + 0.25 * m.haze) * (1 - m.night) : 0;
    this.bright.uniforms.uRays!.value = this.mix.uRays!.value = rays;
    this.bright.uniforms.uFrom!.value = 0.92 - 0.2 * m.night;
    this.mix.uGlow!.value = (0.3 + 0.3 * m.night) / this.o.bloom * 1.6;
  }

  private spread(renderer: THREE.WebGLRenderer, frame: THREE.Texture): void {
    const { glow } = this;
    this.step(renderer, this.bright, frame, this.size, glow[0]!);
    for (let i = 1; i < glow.length; i++) this.step(renderer, this.down, glow[i - 1]!.texture, glow[i - 1]!, glow[i]!);
    if (this.rays && this.mix.uRays!.value > 0.01) this.step(renderer, this.ray, glow[Math.min(1, glow.length - 1)]!.texture, null, this.rays);
    for (let i = glow.length - 1; i > 0; i--) this.step(renderer, this.up, glow[i]!.texture, glow[i]!, glow[i - 1]!);
  }

  private step(renderer: THREE.WebGLRenderer, p: THREE.ShaderMaterial, from: THREE.Texture, texel: { x: number; y: number } | THREE.WebGLRenderTarget | null, to: THREE.WebGLRenderTarget): void {
    p.uniforms.tMap!.value = from;
    if (texel) (p.uniforms.uTexel!.value as THREE.Vector2).set(1 / ('width' in texel ? texel.width : texel.x), 1 / ('height' in texel ? texel.height : texel.y));
    this.draw(renderer, p, to);
  }

  private draw(renderer: THREE.WebGLRenderer, p: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = p; renderer.setRenderTarget(to); this.quad.render(renderer); if (to) renderer.setRenderTarget(null);
  }

  /** Compares this camera with the last one. False when nothing moved enough to see. */
  private move(camera: THREE.PerspectiveCamera, dt: number): boolean {
    const u = this.motion.uniforms, now = this.now.copy(camera.matrixWorldInverse).setPosition(0, 0, 0).premultiply(camera.projectionMatrix), back = u.uBack!.value as THREE.Matrix4;
    back.copy(now).invert().premultiply(this.last); this.last.copy(now);
    const at = this.v.setFromMatrixPosition(camera.matrixWorld), had = this.seen, dist = at.distanceTo(this.was), speed = dt > 0 ? dist / dt : 0;
    const dx = at.x - this.was.x, dy = at.y - this.was.y, dz = at.z - this.was.z; this.was.copy(at); this.seen = true;
    if (!had || dt <= 0 || dt > 0.1 || speed > CUT) return false;
    const shutter = u.uShutter!.value = Math.min(1, SHUTTER / dt), fast = Math.max(0, speed - FAST);
    const head = at.set(at.x + dx * 1000, at.y + dy * 1000, at.z + dz * 1000).project(camera), front = head.z < 1 && Math.abs(head.x) < 1.5 && Math.abs(head.y) < 1.5;
    u.uSpeed!.value = front ? Math.min(0.05, fast * 0.0022) : 0; (u.uHeading!.value as THREE.Vector2).set(head.x * 0.5 + 0.5, head.y * 0.5 + 0.5);
    const turn = this.v.set(0, 0, 1).applyMatrix4(back); turn.z = 0;
    return turn.length() * shutter > STILL || u.uSpeed!.value > 0.002;
  }
}

function pass(fragmentShader: string, uniforms: Uniforms, src?: THREE.BlendingSrcFactor, dst?: THREE.BlendingDstFactor): THREE.ShaderMaterial {
  const blend = src !== undefined && dst !== undefined ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: src, blendDst: dst, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true } as const : { blending: THREE.NoBlending } as const;
  return new THREE.ShaderMaterial({ vertexShader: P.QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...blend });
}
