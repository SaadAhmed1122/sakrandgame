/** The real town and the real interface over made-up battle values. Only for pictures and measurements; never shipped. */
import * as THREE from 'three';
import { events, intents } from '../../../src/core/bus';
import type { Quality, SimView } from '../../../src/core/contracts';
import type { BattleView, FighterView } from '../../../src/core/battle';
import { InputManager } from '../../../src/engine/input';
import { createRoadGraph } from '../../../src/engine/roadGraph';
import { createCollision } from '../../../src/engine/collision';
import { createSaves } from '../../../src/engine/saves';
import { createSettings } from '../../../src/engine/settings';
import { createStateMachine } from '../../../src/engine/stateMachine';
import { createFx } from '../../../src/fx';
import { blockForm } from '../../../src/render/blockTexture';
import { loadTown, WorldRenderer } from '../../../src/render/worldRenderer';
import { createCity } from '../../../src/world/cityData';
import { createUi } from '../../../src/ui';
import { FakeSim } from '../../../src/ui/dev/fakeSim';
import { fakeBattle, fakeFighters, fullBag, type FakeBattle } from './fakeBattle';

const quality = (new URLSearchParams(location.search).get('q') ?? 'low') as Quality;

async function main(): Promise<void> {
  const settings = createSettings(localStorage, events), saves = createSaves(localStorage), state = createStateMachine(events);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
  document.querySelector('#stage')!.append(renderer.domElement);
  const base = '/assets/', town = await loadTown(base), { json } = town, world = await WorldRenderer.load(base, town, quality, 4, blockForm(renderer), () => undefined);
  const city = createCity(json), collision = createCollision(), roads = createRoadGraph(json);
  collision.finalize();
  const input = new InputManager(renderer.domElement, settings), sim = new FakeSim(city, roads), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 2500);
  sim.go('station'); sim.moving = false; sim.hud.route = []; sim.hud.target = null; sim.player.id = 1;
  const fx = createFx({ scene: world.scene, skyMap: world.materials.env.tSky.value!, settings, quality: () => quality, surfaceAt: (x, z) => city.surfaceAt(x, z) });
  const view = sim.view as SimView & { battle?: BattleView; fighters?: readonly FighterView[] };
  let live = false;
  const ui = createUi({ root: document.querySelector<HTMLElement>('#ui')!, city, settings, saves, input, collision, sim: () => (live ? sim : null) });
  const size = (): void => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  const sent: string[] = [];
  for (const k of ['startBattle', 'battleAgain', 'watchNext', 'bagAction', 'sendComms', 'pause', 'resume', 'quitToMenu', 'setWaypoint'] as const) intents.on(k, (v) => sent.push(`${k} ${JSON.stringify(v)}`));
  intents.on('pause', () => void state.go('PAUSED')); intents.on('resume', () => void state.go('PLAYING'));
  intents.on('quitToMenu', () => { if (state.go('MENU')) { live = false; delete view.battle; input.setBattle(false); } });
  input.onAction('pause', () => void state.go('PAUSED'));

  const battle: { b: FakeBattle } = { b: fakeBattle(city, sim.player.pose) };
  function begin(): void {
    battle.b = fakeBattle(city, sim.player.pose); view.battle = battle.b; view.fighters = fakeFighters(sim.player.pose);
    input.setBattle(true); live = true;
    state.go('LOADING'); events.emit('worldReset', {}); events.emit('loading', { ratio: 1, label: 'loading.ready' }); state.go('PLAYING');
  }
  const cam = { yaw: sim.player.pose.yaw, pitch: 0, fov: 62, free: null as [number, number, number] | null };
  let last = performance.now();
  /** Time of the interface alone, in milliseconds per picture. */
  const times: number[] = [];
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const p = sim.player.pose, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), up = live ? battle.b.me.altitude : 0;
    camera.fov = cam.fov; camera.updateProjectionMatrix();
    if (cam.free) camera.position.set(p.x + cam.free[0], p.y + cam.free[1], p.z + cam.free[2]); else camera.position.set(p.x - s * 3.2 - c * 0.5, p.y + 1.9 + up, p.z - c * 3.2 + s * 0.5);
    camera.lookAt(camera.position.x + s, camera.position.y + cam.pitch, camera.position.z + c);
    const look = input.consumeLook(); looked.x += look.dx; looked.y += look.dy;
    fx.update(dt, camera, live ? view : null);
    const u = world.materials.env, e = fx.env;
    u.uTime.value = now / 1000; u.uNight.value = e.night; u.uSkyHorizon.value.copy(e.fogColor); u.uSkyTop.value.setRGB(0.16, 0.34, 0.66);
    world.update(camera, p.x, p.z, sim.clock.minutes);
    renderer.info.reset(); world.render(renderer, camera, p.x, p.z); draws.now = renderer.info.render.calls;
    const t = performance.now(); ui.update(dt, cam.yaw); times.push(performance.now() - t); if (times.length > 600) times.shift();
    requestAnimationFrame(frame);
  };
  const looked = { x: 0, y: 0 }, draws = { now: 0 };
  Object.assign(window, { bench: { sim, view, battle, state, settings, input, fx, cam, begin, fullBag, sent, times, looked, draws, events, renderer, saves } });
  requestAnimationFrame(frame);
  state.go('MENU');
}
main().catch((err: unknown) => { console.error(err); document.body.append(String(err)); });
