import * as THREE from 'three';

/** Height of the mirror: the roads of the town are level. */
const LEVEL = 0.02, DRY = 0.03;

export interface MirrorUniforms { tMirror: THREE.IUniform<THREE.Texture | null>; uMirror: THREE.IUniform<number>; uScreen: THREE.IUniform<THREE.Vector2> }
export const mirrorUniforms = (): MirrorUniforms => ({ tMirror: { value: null }, uMirror: { value: 0 }, uScreen: { value: new THREE.Vector2(1, 1) } });

/** Draws the town upside down for wet roads. Costs a second pass over the scene, so it runs only while the ground is wet. */
export class Mirror {
  private readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
  private readonly camera = new THREE.PerspectiveCamera(); private readonly size = new THREE.Vector2();
  private readonly at = new THREE.Vector3(); private readonly dir = new THREE.Vector3(); private readonly clear = new THREE.Color();
  private readonly shown: boolean[] = [];

  /** `scale`: share of the screen resolution. `hidden`: what a puddle does not show, above all the ground itself. */
  constructor(private readonly scale: number, private readonly u: MirrorUniforms, private readonly hidden: readonly THREE.Object3D[], private readonly hiddenNames: readonly string[]) { u.tMirror.value = this.target.texture; }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, wet: number, on: boolean): void {
    const strength = on ? Math.min(1, Math.max(0, wet - DRY) * 1.6) : 0;
    this.u.uMirror.value = strength;
    if (strength === 0 || camera.position.y < LEVEL) { this.u.uMirror.value = 0; return; }
    renderer.getDrawingBufferSize(this.size); this.u.uScreen.value.copy(this.size);
    const w = Math.max(4, Math.round(this.size.x * this.scale)), h = Math.max(4, Math.round(this.size.y * this.scale));
    if (w !== this.target.width || h !== this.target.height) this.target.setSize(w, h);
    this.place(camera);
    this.hide(scene);
    const alpha = renderer.getClearAlpha(); renderer.getClearColor(this.clear);
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(this.target);
    renderer.clear(); renderer.render(scene, this.camera);
    renderer.setRenderTarget(null); renderer.setClearColor(this.clear, alpha);
    this.show(scene);
  }

  dispose(): void { this.target.dispose(); }

  /** The same view from below the road. The picture comes out turned left to right; the ground shader turns it back. */
  private place(from: THREE.PerspectiveCamera): void {
    const c = this.camera;
    this.at.setFromMatrixPosition(from.matrixWorld); from.getWorldDirection(this.dir);
    c.position.set(this.at.x, 2 * LEVEL - this.at.y, this.at.z);
    c.up.set(0, 1, 0).applyQuaternion(from.quaternion); c.up.y *= -1;
    this.at.copy(c.position); this.at.x += this.dir.x; this.at.y -= this.dir.y; this.at.z += this.dir.z;
    c.lookAt(this.at); c.updateMatrixWorld();
    c.projectionMatrix.copy(from.projectionMatrix); c.projectionMatrixInverse.copy(from.projectionMatrixInverse);
  }

  private hide(scene: THREE.Scene): void {
    let n = 0;
    for (const o of this.hidden) { this.shown[n++] = o.visible; o.visible = false; }
    for (const o of scene.children) if (this.hiddenNames.includes(o.name)) { this.shown[n++] = o.visible; o.visible = false; }
  }

  private show(scene: THREE.Scene): void {
    let n = 0;
    for (const o of this.hidden) o.visible = this.shown[n++]!;
    for (const o of scene.children) if (this.hiddenNames.includes(o.name)) o.visible = this.shown[n++]!;
  }
}
