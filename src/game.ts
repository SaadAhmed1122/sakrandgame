import * as THREE from 'three';
import { createAudio } from './audio';
import { events, intents } from './core/bus';
import type { CityService, CollisionService, Difficulty, Quality, RoadGraphService, SaveData, SettingsService, SimulationApi, SimView } from './core/contracts';
import { wrapAngle } from './core/contracts';
import type { BattleView } from './core/battle';
import { createCollision } from './engine/collision';
import type { InputManager } from './engine/input';
import { createLoop } from './engine/loop';
import { createRoadGraph } from './engine/roadGraph';
import type { createSaves } from './engine/saves';
import type { createStateMachine } from './engine/stateMachine';
import { createFx } from './fx';
import { MISSIONS } from './data/missions';
import { createBattle } from './gameplay/battle';
import { Simulation } from './gameplay/simulation';
import { BattleCamera } from './render/battleCamera';
import { BattleRenderer } from './render/battleRenderer';
import { CameraRig } from './render/cameraRig';
import { MarkerRenderer } from './render/markers';
import { Faces } from './render/faces';
import { PeopleRenderer } from './render/peopleRenderer';
import { QUALITY } from './data/quality';
import { PerformanceGuard } from './render/quality';
import { WorldRenderer } from './render/worldRenderer';
import { createUi } from './ui';
import { playFullscreen } from './ui/screens/fullscreen';
import { createCity } from './world/cityData';
import { addCityColliders } from './world/colliders';

export interface GameParts {
  renderer: THREE.WebGLRenderer; quality: Quality; world: WorldRenderer; people: PeopleRenderer | null;
  city: CityService; collision: CollisionService; roads: RoadGraphService;
  settings: SettingsService; saves: ReturnType<typeof createSaves>; input: InputManager; state: ReturnType<typeof createStateMachine>;
}

const AUTOSAVE_SECONDS = 60;
/** Minute of the day behind the main menu: the shops are open. */
const MENU_TIME = 12 * 60;
const FINALE = MISSIONS[MISSIONS.length - 1]!.id;

/** Below this share of full sharpness the device is struggling, and glow, rays, mirror and blur are left out. */
const EFFECTS = 0.8;

/** Runs the game: owns the current simulation and connects it with rendering, UI, effects and sound. */
export class Game {
  sim: SimulationApi | null = null;
  readonly rig: CameraRig;
  private readonly shoulder: BattleCamera; private readonly arena: BattleRenderer;
  private readonly fx; private readonly audio; private readonly ui; private readonly markers: MarkerRenderer; private readonly scaler: PerformanceGuard;
  private readonly loop; private time = 0; private sinceSave = 0; private restore: SaveData | null = null; private busy = false; private aborting = false; private ending: 'GAME_OVER' | 'VICTORY' | null = null; private menuYaw = 0.6; private stale = true;

  constructor(readonly parts: GameParts, uiRoot: HTMLElement) {
    const { renderer, quality, world, people, city, settings, saves, input, collision } = parts;
    this.rig = new CameraRig(city, collision, settings, innerWidth / innerHeight);
    this.shoulder = new BattleCamera(city, collision, settings); this.arena = new BattleRenderer(world.pack, world.materials, quality);
    this.fx = createFx({ scene: world.scene, skyMap: world.materials.env.tSky.value!, settings, quality: () => quality, surfaceAt: (x, z) => city.surfaceAt(x, z) });
    this.audio = createAudio({ settings, city, collision });
    this.ui = createUi({ root: uiRoot, city, settings, saves, input, sim: () => this.sim, collision, overHead: (id) => this.overHead(id) });
    this.markers = new MarkerRenderer(world.pack, world.materials);
    world.scene.add(this.markers.group, this.arena.group);
    if (people) { world.scene.add(people.group); people.faces = this.faces; }
    for (const g of [this.markers.group, this.arena.group, people?.group]) if (g) g.matrixAutoUpdate = false; // the groups stay, only what is in them moves
    this.scaler = new PerformanceGuard(renderer, quality, (k) => { world.setDetail(k); people?.setDetail(k); });
    this.addSmoke();
    this.loop = createLoop({ step: () => this.step(), render: (a, dt) => this.render(a, dt) });
    this.wireIntents(); this.wireEvents(); this.wireBrowser();
  }

  start(): void { this.loop.start(); this.parts.state.go('MENU'); }

  /** How good the others were in the last battle. */
  private rivals: Difficulty = 'normal';
  /** Blinking and moving lips. */
  private readonly faces = new Faces(events, 0);
  /** Last person who spoke in the conversation that is running. */
  private speaker: number | null = null;

  private step(): void { this.sim?.step(this.parts.input.sample(this.rig.yaw, this.rig.pitch)); }

  private render(alpha: number, dt: number): void {
    // Nothing moves while the game is paused or the map is open, so the last picture stays and the battery is spared.
    if (this.parts.state.state === 'PAUSED' && !this.stale) { this.audio.update(dt, null, this.rig.camera.position.x, this.rig.camera.position.z, this.rig.yaw, this.rig.camera.position.y); this.ui.update(dt, this.rig.yaw); return; }
    this.stale = false;
    const { world, people, input, state, renderer } = this.parts, view = this.sim?.view ?? null, playing = state.state === 'PLAYING', a = playing ? alpha : 1;
    this.time += playing || !view ? dt : 0;
    if (this.ending && playing) { const to = this.ending; this.ending = null; state.go(to); }
    const look = input.consumeLook(), zoom = input.consumeZoom();
    this.rig.partner = view && this.speaker !== null ? view.npcs.find((n) => n.id === this.speaker)?.pose ?? null : null;
    if (view?.battle) this.aim(view, view.battle, a, dt, playing ? look : STILL);
    else if (view && state.state !== 'MENU') this.rig.update(view, a, dt, playing ? look : STILL, playing ? zoom : 0, this.fx.shake());
    else this.menuCamera(dt);
    const cam = this.rig.camera, at = view ? view.player.pose : cam.position;
    this.fx.update(dt, cam, view);
    this.syncEnvironment();
    world.update(cam, at.x, at.z, view?.clock.minutes ?? MENU_TIME);
    if (view) {
      world.vehicles.update(view, a, cam, world.contact);
      if (people) { people.hidePlayer = view.battle ? this.shoulder.scoped : this.rig.firstPerson && view.player.vehicleId !== null; this.faces.update(playing ? dt : 0, this.audio.mouths); people.update(view, a, playing ? dt : 0, cam, world.vehicles, world.contact); }
      this.markers.update(view.markers, this.time, at.x, at.z);
    }
    if (view) this.arena.update(view, a, cam.position, world.contact); else this.arena.hide();
    world.moment.motion = playing && !this.parts.settings.value.reducedMotion && (view?.player.vehicleId ?? null) !== null;
    world.render(renderer, cam, at.x, at.z, dt);
    this.audio.update(dt, playing ? view : null, cam.position.x, cam.position.z, this.rig.yaw, cam.position.y);
    this.ui.update(dt, this.rig.yaw);
    if (playing) { this.scaler.sample(dt); this.autosave(dt); }
  }

  private aim(view: SimView, b: BattleView, a: number, dt: number, look: { dx: number; dy: number }): void {
    const { rig, shoulder } = this;
    rig.yaw = wrapAngle(rig.yaw + look.dx); rig.pitch = BattleCamera.clampPitch(rig.pitch + look.dy);
    shoulder.update(rig.camera, view, b, a, dt, rig.yaw, rig.pitch, this.fx.shake());
    this.parts.input.setLookScale(shoulder.lookScale);
  }

  private readonly head = new THREE.Vector3();
  private overHead(id: number): { x: number; y: number } | null {
    const n = this.sim?.view.npcs.find((p) => p.id === id);
    if (!n) return null;
    const v = this.head.set(n.pose.x, n.pose.y + (n.anim === 'sit' ? 1.15 : 1.95), n.pose.z).project(this.rig.camera);
    return v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  /** Slow turn above the Station Road bazaar behind the title. */
  private menuCamera(dt: number): void {
    if (!this.parts.settings.value.reducedMotion) this.menuYaw += dt * 0.022;
    const p = this.parts.city.placePosition('station'), c = this.rig.camera;
    c.position.set(p.x + Math.sin(this.menuYaw) * 62, 19, p.z + Math.cos(this.menuYaw) * 62); c.lookAt(p.x, 5, p.z);
  }

  private syncEnvironment(): void {
    const e = this.fx.env, u = this.parts.world.materials.env;
    u.uTime.value = this.time; u.uNight.value = e.night; u.uWet.value = e.wetness; u.uWind.value = e.wind; u.uPower.value = e.outage ? 0 : 1;
    u.uCloud.value = e.cloud; u.uHaze.value = e.haze; u.uDrift.value = e.drift;
    const m = this.parts.world.moment; m.sun.copy(e.sunDir); m.night = e.night; m.haze = e.haze; m.effects = this.scaler.current > EFFECTS;
    u.uSkyHorizon.value.copy(e.fogColor); u.uSkyTop.value.setRGB(0.16, 0.34, 0.66).multiplyScalar(1 - e.night * 0.94).lerp(e.fogColor, e.dustTint * 0.8);
  }

  private async begin(save: SaveData | null, battle: Difficulty | null = null): Promise<void> {
    const { state, city, collision, roads, settings, quality, input } = this.parts;
    if (this.busy || !state.go('LOADING')) return;
    this.busy = true;
    try {
      this.sim?.dispose(); this.sim = null; this.markers.clear(); this.ending = null;
      events.emit('worldReset', {}); events.emit('loading', { ratio: 0.2, label: 'loading.city' });
      await frame();
      const seed = (Date.now() ^ 0x5a4b) >>> 0;
      const deps = { city, collision, roads, events, intents, difficulty: battle ?? save?.difficulty ?? settings.value.difficulty, voiceLang: () => settings.value.voiceLang, seed, density: QUALITY[quality].density };
      const sim = battle ? createBattle(deps) : new Simulation(deps);
      this.sim = sim;
      if (save) sim.load(save);
      this.restore = save;
      input.setBattle(battle !== null); if (sim.view.battle) input.useBag(sim.view.battle.me.bag);
      this.shoulder.reset(); this.rig.snap((sim.view.battle?.planes[0] ?? sim.view.player).pose.yaw); // the player's own direction is not known before the first step
      this.parts.world.setBattle(battle !== null);
      this.rig.update(sim.view, 1, 0.016, { dx: 0, dy: 0 }, 0, new THREE.Vector3());
      events.emit('loading', { ratio: 0.7, label: 'loading.shaders' });
      await frame();
      this.parts.world.update(this.rig.camera, sim.view.player.pose.x, sim.view.player.pose.z, sim.view.clock.minutes);
      await this.parts.renderer.compileAsync(this.parts.world.scene, this.rig.camera);
      events.emit('loading', { ratio: 1, label: 'loading.ready' });
      await wait(700);
      state.go('PLAYING');
    } catch (err) {
      console.error('Could not start the game', err);
      this.sim?.dispose(); this.sim = null;
      state.go('MENU');
      events.emit('toast', { text: { en: 'The game could not start. Please try again.', ur: 'گیم شروع نہیں ہو سکی۔ دوبارہ کوشش کریں۔', sd: 'راند شروع نه ٿي سگهي. ٻيهر ڪوشش ڪريو.' }, kind: 'bad' });
    } finally { this.busy = false; }
  }

  private wireIntents(): void {
    const { state, saves, settings } = this.parts;
    intents.on('newGame', ({ difficulty }) => { void playFullscreen(); settings.set('difficulty', difficulty); void this.begin(null); });
    intents.on('continueGame', ({ slot }) => {
      void playFullscreen();
      const d = saves.read(slot);
      if (d) void this.begin(d); else events.emit('toast', { text: { en: 'This save could not be read.', ur: 'یہ محفوظ گیم پڑھی نہیں جا سکی۔', sd: 'هي محفوظ راند پڙهي نه سگهي.' }, kind: 'bad' });
    });
    intents.on('startBattle', ({ difficulty }) => { void playFullscreen(); this.rivals = difficulty; void this.begin(null, difficulty); });
    intents.on('battleAgain', () => void this.begin(null, this.rivals));
    intents.on('restartCheckpoint', () => void this.begin(this.restore));
    intents.on('saveGame', ({ slot }) => this.save(slot));
    intents.on('pause', () => void state.go('PAUSED'));
    intents.on('resume', () => { void playFullscreen(); state.go('PLAYING'); });
    intents.on('cameraMode', () => this.rig.cycleMode());
    intents.on('quitToMenu', () => {
      if (state.state === 'PAUSED') this.save(0);
      if (state.go('MENU')) { this.sim?.dispose(); this.sim = null; this.markers.clear(); this.ending = null; this.parts.input.setBattle(false); this.parts.world.setBattle(false); }
    });
  }

  private wireEvents(): void {
    const { state, input } = this.parts;
    events.on('settingsChanged', () => { this.stale = true; });
    events.on('stateChanged', ({ to }) => { this.stale = true; this.loop.setSimulating(to === 'PLAYING'); input.setEnabled(to === 'PLAYING'); });
    events.on('missionStarted', () => this.save(0));
    events.on('missionCompleted', ({ id }) => { this.save(0); if (id === FINALE) this.ending = 'VICTORY'; });
    // Saved inside the failing tick: only that save still leads back to the mission's last checkpoint.
    events.on('missionFailed', () => { if (this.aborting) return; this.save(0); this.ending = 'GAME_OVER'; });
    // Giving up a mission is a choice, not a defeat: play goes on, and the save must not reopen the mission.
    intents.on('abortMission', () => { this.aborting = true; queueMicrotask(() => { this.aborting = false; if (this.sim) this.save(0); }); });
    events.on('dialogue', (e) => { if (!e) this.speaker = null; else if (e.actor !== null) this.speaker = e.actor; });
    input.onAction('pause', () => { if (state.state === 'PLAYING') state.go('PAUSED'); });
    input.onAction('camera', () => this.rig.cycleMode());
  }

  private wireBrowser(): void {
    const { renderer, state } = this.parts;
    const resize = (): void => { this.stale = true; this.scaler.apply(); this.rig.camera.aspect = innerWidth / innerHeight; this.rig.camera.updateProjectionMatrix(); };
    addEventListener('resize', resize); addEventListener('orientationchange', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && state.state === 'PLAYING') { this.save(0); state.go('PAUSED'); } });
    const unlock = (): void => this.audio.unlock();
    for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock); // a finger may start sound only when it lifts
    renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.sim) this.save(0); setTimeout(() => location.reload(), 400); });
  }

  /** A battle leaves the story and its saves alone. */
  private save(slot: number): void {
    if (!this.sim || this.sim.view.battle) return;
    this.sinceSave = 0;
    const data = this.sim.save();
    this.restore = data;
    events.emit('saved', { slot, ok: this.parts.saves.write(slot, data) });
  }

  private autosave(dt: number): void { this.sinceSave += dt; if (this.sinceSave > AUTOSAVE_SECONDS && (this.sim?.view.hud.stars ?? 1) === 0) this.save(0); }

  private addSmoke(): void {
    const { pack } = this.parts.world;
    for (const [asset, list] of Object.entries(pack.manifest.empties)) for (const row of this.parts.city.json.instances[asset] ?? []) for (const [name, x, y, z] of list) {
      if (!name.startsWith('FX_Smoke')) continue;
      const yaw = (row[2] * Math.PI) / 180; this.fx.addSmokeSource(row[0] + x * Math.cos(yaw) + z * Math.sin(yaw), y, -row[1] - x * Math.sin(yaw) + z * Math.cos(yaw));
    }
  }
}

const STILL = { dx: 0, dy: 0 } as const;
const frame = (): Promise<void> => new Promise((r) => { requestAnimationFrame(() => r()); });
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

/** Physics and navigation data built once per page. */
export function buildStatics(world: WorldRenderer, json: CityService['json']): Pick<GameParts, 'city' | 'collision' | 'roads'> {
  const city = createCity(json), collision = createCollision();
  addCityColliders(json, world.pack.manifest.colliders, collision);
  return { city, collision, roads: createRoadGraph(json) };
}
