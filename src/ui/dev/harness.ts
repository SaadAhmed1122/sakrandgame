/** Bench page for UI, sky and sound: the real town and the real UI over a fake simulation. Not part of the game build. */
import * as THREE from 'three';
import { createAudio } from '../../audio';
import { events, intents } from '../../core/bus';
import type { GameEvents, Quality } from '../../core/contracts';
import { InputManager } from '../../engine/input';
import { createLoop } from '../../engine/loop';
import { createRoadGraph } from '../../engine/roadGraph';
import { createCollision } from '../../engine/collision';
import { createSaves } from '../../engine/saves';
import { createSettings } from '../../engine/settings';
import { createStateMachine } from '../../engine/stateMachine';
import { createFx } from '../../fx';
import { CameraRig } from '../../render/cameraRig';
import { filmLight } from '../../render/film';
import { blockForm } from '../../render/blockTexture';
import { loadTown, WorldRenderer } from '../../render/worldRenderer';
import { createCity } from '../../world/cityData';
import { createUi } from '..';
import { FakeSim } from './fakeSim';

const query = new URLSearchParams(location.search), quality = (query.get('q') ?? 'medium') as Quality;

async function main(): Promise<void> {
  const settings = createSettings(localStorage, events), saves = createSaves(localStorage), state = createStateMachine(events);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  filmLight(renderer);
  renderer.shadowMap.enabled = quality !== 'low'; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.querySelector('#stage')!.append(renderer.domElement);
  const base = `${import.meta.env.BASE_URL}assets/`, town = await loadTown(base), { json } = town, world = await WorldRenderer.load(base, town, quality, 4, blockForm(renderer), () => undefined);
  const city = createCity(json), collision = createCollision(), roads = createRoadGraph(json);
  collision.finalize();
  const input = new InputManager(renderer.domElement, settings), sim = new FakeSim(city, roads), rig = new CameraRig(city, collision, settings, innerWidth / innerHeight);
  const fx = createFx({ scene: world.scene, skyMap: world.materials.env.tSky.value!, settings, quality: () => quality, surfaceAt: (x, z) => city.surfaceAt(x, z) }), audio = createAudio({ settings, city });
  let live: FakeSim | null = null;
  /** Fixed view for sky pictures: position and target. */
  const shot: { from: THREE.Vector3 | null; to: THREE.Vector3 } = { from: null, to: new THREE.Vector3() };
  const ui = createUi({ root: document.querySelector<HTMLElement>('#ui')!, city, settings, saves, input, sim: () => live });
  const size = (): void => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); rig.camera.aspect = innerWidth / innerHeight; rig.camera.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
  intents.on('newGame', () => begin()); intents.on('continueGame', () => begin());
  intents.on('pause', () => void state.go('PAUSED')); intents.on('resume', () => void state.go('PLAYING'));
  intents.on('quitToMenu', () => { if (state.go('MENU')) live = null; });
  intents.on('saveGame', ({ slot }) => events.emit('saved', { slot, ok: saves.write(slot, sim.save()) }));
  input.onAction('pause', () => void state.go('PAUSED'));

  function begin(): void { live = sim; state.go('LOADING'); events.emit('worldReset', {}); events.emit('loading', { ratio: 1, label: 'loading.ready' }); rig.snap(sim.player.pose.yaw); state.go('PLAYING'); }

  let time = 0;
  const render = (alpha: number, dt: number): void => {
    time += dt;
    const p = live ? sim.player.pose : city.placePosition('station');
    if (live) rig.update(sim.view, alpha, dt, input.consumeLook(), input.consumeZoom(), fx.shake());
    else { rig.camera.position.set(p.x + 40, 19, p.z + 48); rig.camera.lookAt(p.x, 5, p.z); }
    if (shot.from) { rig.camera.position.copy(shot.from); rig.camera.lookAt(shot.to); }
    fx.update(dt, rig.camera, live ? sim.view : null);
    const u = world.materials.env, e = fx.env;
    u.uTime.value = time; u.uNight.value = e.night; u.uWet.value = e.wetness; u.uWind.value = e.wind; u.uPower.value = e.outage ? 0 : 1;
    u.uSkyHorizon.value.copy(e.fogColor); u.uSkyTop.value.setRGB(0.16, 0.34, 0.66).multiplyScalar(1 - e.night * 0.94).lerp(e.fogColor, e.dustTint * 0.8);
    world.update(rig.camera, p.x, p.z, sim.view.clock.minutes);
    if (live) world.vehicles.update(sim.view, alpha, rig.camera, world.contact);
    world.render(renderer, rig.camera, p.x, p.z);
    audio.update(dt, live && state.state === 'PLAYING' ? sim.view : null, rig.camera.position.x, rig.camera.position.z, rig.yaw);
    ui.update(dt, rig.yaw);
  };
  const loop = createLoop({ step: () => live?.step(input.sample(rig.yaw)), render });
  events.on('stateChanged', ({ to }) => { loop.setSimulating(to === 'PLAYING'); });
  const emit = <K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void => events.emit(type, payload);
  Object.assign(window, { bench: { sim, state, settings, input, fx, audio, shot, rig, city, renderer, begin, emit, saves } });
  loop.start();
  state.go('MENU');
}

main().catch((err: unknown) => { console.error(err); document.body.append(String(err)); });
