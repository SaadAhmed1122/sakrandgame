/** Developer page: fixed views of the static city. Driven by scripts/tools/shoot.mjs through window.view(). */
import * as THREE from 'three';
import type { Quality } from '../core/contracts';
import { ANIMATIONS, CHARACTER_IDS, makePose, VEHICLE_IDS, type NpcView, type SimView, type VehicleView } from '../core/contracts';
import { filmLight } from '../render/film';
import { PeopleRenderer } from '../render/peopleRenderer';
import { blockForm } from '../render/blockTexture';
import { loadTown, WorldRenderer } from '../render/worldRenderer';

const q = (new URLSearchParams(location.search).get('q') ?? 'high') as Quality;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
filmLight(renderer); renderer.shadowMap.enabled = q !== 'low';
const town = await loadTown('assets/'), { json } = town, world = await WorldRenderer.load('assets/', town, q, 8, blockForm(renderer), () => undefined);
await world.loadDetails('assets/', blockForm(renderer));
const { scene, materials } = world, camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.25, 5000);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.4), hemi = new THREE.HemisphereLight(0xa8c4e8, 0x9a7d55, 1.25);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
scene.add(sun, sun.target, hemi); scene.background = new THREE.Color(0xb9c6cc); scene.fog = new THREE.FogExp2(0xc9bfa8, 0.0011);

const people = PeopleRenderer.create(world.pack, materials, q);
if (people) scene.add(people.group);

/** A parade of every vehicle and character in front of the camera. */
function parade(x: number, z: number, yaw: number): SimView {
  const at = (r: number, f: number): [number, number] => [x + Math.sin(yaw) * f - Math.cos(yaw) * r, z + Math.cos(yaw) * f + Math.sin(yaw) * r];
  const vehicles = VEHICLE_IDS.map((type, i): VehicleView => { const [vx, vz] = at((i - 4) * 4, 17 + (i % 2) * 2); return { id: i + 1, type, paint: i, variant: i, pose: makePose(vx, 0, vz, yaw + 2.6), trailer: null, loaded: 1, speed: 0, steer: 0.3, wheelSpin: 0, swayPitch: 0, swayRoll: 0, lights: true, braking: true, beacon: true, horn: false, health: 1, driver: i % 2 ? 'man_a' : 'vendor', passengers: 1, parked: false }; });
  const npcs = [...CHARACTER_IDS, ...CHARACTER_IDS].map((char, i): NpcView => { const [px, pz] = at((i % 13 - 6) * 1.05, i < 13 ? 6 : 9.5); return { id: 100 + i, char, cloth: i * 3, pose: makePose(px, 0, pz, yaw + Math.PI), anim: ANIMATIONS[i % ANIMATIONS.length]!, animRate: 1, visible: true, carrying: null }; });
  return { vehicles, npcs, player: { ...npcs[0]!, visible: false, vehicleId: null, stamina: 1, health: 1, onFoot: true }, loose: [], markers: [], hud: null as never, clock: null as never };
}

const api = {
  parade(x: number, y: number, tx: number, ty: number, night = 0): object {
    api.view(x, y, 1.7, tx, ty, 1.2, night);
    const view = parade(x, -y, Math.atan2(tx - x, y - ty));
    world.vehicles.update(view, 1, camera, world.contact); people?.update(view, 1, 0.4, camera, world.vehicles, world.contact);
    world.render(renderer, camera, camera.position.x, camera.position.z);
    return { calls: renderer.info.render.calls };
  },
  json,
  view(x: number, y: number, h: number, tx: number, ty: number, th: number, night = 0): object {
    camera.position.set(x, h, -y); camera.lookAt(tx, th, -ty);
    const f = new THREE.Vector3(tx, 0, -ty).sub(camera.position).setY(0).normalize().multiplyScalar(45).add(camera.position).setY(0);
    sun.target.position.copy(f); sun.position.copy(f).add(new THREE.Vector3(-90, 130, 80));
    sun.intensity = night ? 0.12 : 3.4; hemi.intensity = night ? 0.22 : 1.25; materials.env.uNight.value = night;
    (scene.background as THREE.Color).set(night ? 0x0a1020 : 0xb9c6cc); (scene.fog as THREE.FogExp2).color.set(night ? 0x0c1220 : 0xc9bfa8);
    renderer.info.autoReset = false; renderer.info.reset();
    world.update(camera, f.x, f.z, 720); world.render(renderer, camera, f.x, f.z);
    const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    const gl = renderer.getContext(), t0 = performance.now();
    for (let i = 0; i < 20; i++) { world.update(camera, f.x, f.z, 720); world.render(renderer, camera, f.x, f.z); }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return { ...r, ms: +((performance.now() - t0) / 20).toFixed(2) };
  },
};
Object.assign(window, { api, ready: true });
export type ViewerApi = typeof api;
