import * as THREE from 'three';
import type { GameEvents, Quality, SettingsService, SimView, Weather } from '../core/contracts';
import { events } from '../core/bus';
import { QUALITY } from '../data/quality';
import { BattleFx } from './battle';
import { Emitters, type SurfaceLookup } from './emitters';
import { Lights } from './lights';
import { Atmosphere, sunAt } from './palette';
import { Particles } from './particles';
import { Sky } from './sky';
import { WeatherMesh } from './weatherMesh';

export interface FxEnvironment { sunDir: THREE.Vector3; night: number; wetness: number; wind: number; outage: boolean; fogColor: THREE.Color; dustTint: number; cloud: number; haze: number; drift: number }
export interface Fx {
  update(dt: number, camera: THREE.PerspectiveCamera, view: SimView | null): void;
  /** Camera offset in metres for this frame. The vector is reused. */
  shake(): THREE.Vector3;
  /** A place that always smokes: mill chimneys, the brick kiln. */
  addSmokeSource(x: number, y: number, z: number): void;
  readonly env: FxEnvironment;
}
export interface FxOptions { /** Photographed clouds. */ skyMap: THREE.Texture; scene: THREE.Scene; settings: SettingsService; quality(): Quality; /** Ground type under vehicles, for honest wheel dust. */ surfaceAt?: SurfaceLookup }

/** The hour behind the title screen: late afternoon with a little haze. */
const TITLE_MINUTES = 17 * 60 + 22;
/** Wind blows from the south-west. */
const WIND_X = 0.82, WIND_Z = -0.57;

class FxSystem implements Fx {
  readonly env: FxEnvironment = { sunDir: new THREE.Vector3(0, 1, 0), night: 0, wetness: 0, wind: 0.3, outage: false, fogColor: new THREE.Color(), dustTint: 0, cloud: 0.3, haze: 0, drift: 0 };
  private readonly atmosphere = new Atmosphere();
  private readonly sky: Sky;
  private readonly lights: Lights;
  private readonly fog = new THREE.FogExp2(0xffffff, 0.001);
  private readonly particles: Particles;
  private readonly weather: WeatherMesh;
  private readonly emitters: Emitters;
  private readonly moon = new THREE.Vector3(0, 1, 0);
  private readonly low = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly quality: Quality;
  /** Lives as long as a battle does. */
  private battle: BattleFx | null = null;
  private trauma = 0; private time = 0; private wet = 0; private gust = 0; private paused = false; private hadView = false;

  constructor(private readonly o: FxOptions) {
    this.quality = o.quality();
    const look = QUALITY[this.quality].effects;
    this.sky = new Sky(look.clouds, o.skyMap);
    this.lights = new Lights(this.quality);
    this.particles = new Particles(look.particles);
    this.weather = new WeatherMesh(look.rain, look.dust);
    this.emitters = new Emitters(this.particles, this.quality, o.surfaceAt ?? null);
    o.scene.fog = this.fog;
    o.scene.add(this.sky.mesh, this.particles.mesh, this.weather.group);
    this.lights.addTo(o.scene);
    this.listen();
  }

  private listen(): void {
    events.on('collision', (e) => { this.emitters.collision(e); if (e.player) this.jolt(e); });
    events.on('knockdown', (e) => this.emitters.knockdown(e));
    events.on('footstep', (e) => this.emitters.footstep(e));
    events.on('fireworks', (e) => this.emitters.launch(e));
    events.on('worldReset', () => { this.atmosphere.snap(); this.particles.clear(); this.emitters.reset(); this.trauma = 0; this.wet = 0; });
    events.on('stateChanged', (e) => { this.paused = e.to === 'PAUSED' || e.to === 'GAME_OVER'; });
  }

  private jolt(e: GameEvents['collision']): void { this.trauma = Math.min(1, this.trauma + Math.min(0.8, e.impulse * 0.075)); }

  addSmokeSource(x: number, y: number, z: number): void { this.emitters.addSource(x, y, z); }

  update(dt: number, camera: THREE.PerspectiveCamera, view: SimView | null): void {
    const step = Math.min(dt, 0.1), live = this.paused ? 0 : step, { env } = this;
    if (Boolean(view) !== this.hadView) { this.hadView = Boolean(view); this.atmosphere.snap(); }
    this.time += live;
    const clock = view?.clock, weather: Weather = clock?.weather ?? 'haze', night = clock?.night ?? 0;
    const elevation = sunAt(clock?.minutes ?? TITLE_MINUTES, env.sunDir, this.moon);
    const look = this.atmosphere.update(elevation, weather, step, this.quality);
    this.wet += (look.wet - this.wet) * (1 - Math.exp(-live / (look.wet > this.wet ? 7 : 45)));
    this.gust = look.wind * (0.8 + 0.2 * Math.sin(this.time * 0.7) * Math.sin(this.time * 0.31 + 1));
    env.night = night; env.wetness = this.wet; env.wind = this.gust; env.outage = clock?.outage ?? false; env.dustTint = look.dust; env.cloud = look.cloud; env.haze = look.haze;
    env.fogColor.setRGB(look.horizon[0]!, look.horizon[1]!, look.horizon[2]!, THREE.SRGBColorSpace);
    this.fog.color.copy(env.fogColor);
    this.fog.density = look.fogDensity;
    this.sky.update(look, env.sunDir, this.moon, elevation, night, live); env.drift = this.sky.drift;
    // The switch from sun to moon happens while both are weak, just below the horizon.
    this.lights.update(look, elevation > -5 ? this.keyDir(env.sunDir) : this.moon, camera, view?.player.pose ?? camera.position);
    this.moving(live, camera, view, look.horizon, look.wet, look.dust, elevation);
    this.fight(live, camera, view);
    this.trauma = Math.max(0, this.trauma - step * 1.5);
  }

  private fight(dt: number, camera: THREE.PerspectiveCamera, view: SimView | null): void {
    if (!view?.battle) { this.battle?.dispose(); this.battle = null; return; }
    if (!this.battle) {
      this.battle = new BattleFx(this.particles, this.quality, () => this.o.settings.value.reducedMotion, (amount) => { this.trauma = Math.min(1, this.trauma + amount); });
      this.o.scene.add(this.battle.group);
    }
    this.battle.update(dt, camera.position, view);
  }

  /** Keep the light a little above the ground so shadows stay finite at sunset. */
  private keyDir(sun: THREE.Vector3): THREE.Vector3 {
    this.low.copy(sun);
    if (this.low.y < 0.09) { this.low.y = 0.09; this.low.normalize(); }
    return this.low;
  }

  private moving(dt: number, camera: THREE.PerspectiveCamera, view: SimView | null, fog: Float32Array, wet: number, dust: number, elevation: number): void {
    const wind = this.gust * 9, day = Math.min(1, Math.max(0.16, (elevation + 7) / 18)), warm = elevation < 14 ? 1 - Math.max(0, elevation) / 14 : 0, u = this.particles.uniforms;
    u.uLight.value.set(day * 1.08, day * (1.04 - warm * 0.16), day * (0.99 - warm * 0.3) + (1 - day) * 0.06);
    u.uFogColor.value.fromArray(fog);
    u.uFogDensity.value = this.fog.density;
    this.emitters.update(view, camera.position.x, camera.position.z, dt, this.wet);
    if (dt > 0) this.particles.update(dt, WIND_X * wind * 0.35, WIND_Z * wind * 0.35);
    this.weather.update(dt, camera.position, WIND_X * wind * 1.4, WIND_Z * wind * 1.4, wet, dust, fog);
  }

  shake(): THREE.Vector3 {
    const s = this.o.settings.value, amount = s.reducedMotion ? 0 : this.trauma * this.trauma * s.shake * 0.42, t = performance.now() * 0.001;
    return this.offset.set(Math.sin(t * 61) * Math.sin(t * 23.7 + 1), Math.sin(t * 53 + 2) * Math.sin(t * 31.3), Math.sin(t * 57 + 4) * Math.sin(t * 27.1 + 3)).multiplyScalar(amount);
  }
}

export function createFx(o: FxOptions): Fx { return new FxSystem(o); }
