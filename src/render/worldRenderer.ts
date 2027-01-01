import * as THREE from 'three';
import type { CityJson, CityService, CollisionService, Quality } from '../core/contracts';
import { tradeAt } from '../data/shopHours';
import { QUALITY } from '../data/quality';
import { GroundCover } from '../world/groundCover';
import { AssetPack, type Manifest } from './assetPack';
import { binsFor } from './bins';
import { CityRenderer } from './cityRenderer';
import type { ContactShadows } from './contactShadows';
import { CoverRenderer, bazaarLots, landmarkLots } from './coverRenderer';
import { createWires } from './dressing';
import { VehicleRenderer } from './entityRenderer';
import { createFarCity, toHouses } from './farCity';
import { Fields } from './fields';
import { Downloads, loadFile } from './files';
import { HouseRenderer } from './houseRenderer';
import { Materials } from './materials';
import { Mirror } from './mirror';
import { NightLights } from './nightLights';
import { Post, type Moment } from './post';
import { Shutters } from './shutters';
import { sharpen, type BlockForm } from './blockTexture';
import { StillGroup, toBox, toSphere } from './tiles';
import { GOODS, loadTextures } from './textures';

/** At this many fog lengths less than 0.05 percent of the colour behind gets through. */
const HIDDEN = 2.8;

/** Still shadows are redrawn after this many metres, or this many frames because the sun moves. */
const SHADOW_STEP = 5, SHADOW_FRAMES = 240;

/** What the menu and the rules of the game need to know about the town: no models and no pictures. */
export interface Town { manifest: Manifest; json: CityJson }

export async function loadTown(base: string): Promise<Town> {
  const read = async (name: string): Promise<unknown> => JSON.parse(new TextDecoder().decode(await loadFile(base + name)));
  const [manifest, json] = await Promise.all([read('manifest.json'), read('city.json')]);
  return { manifest: manifest as Manifest, json: json as CityJson };
}

/** Everything that is always there: ground, buildings, crops, wires, vehicles. */
export class WorldRenderer {
  readonly scene = new THREE.Scene();
  readonly city: CityRenderer; readonly vehicles: VehicleRenderer; readonly contact: ContactShadows;
  private readonly shutters: Shutters; private readonly houses: HouseRenderer;
  private readonly far: ReturnType<typeof createFarCity>; private readonly wires: ReturnType<typeof createWires>; private readonly fields: Fields; private readonly pools: NightLights;
  private readonly tiles: StillGroup; private detail = 1; private frame = 0; private readonly shadowAt = new THREE.Vector2(1e9, 0);
  private cover: CoverRenderer | null = null;
  private readonly mirror: Mirror | null; private readonly post: Post | null;
  /** Set by the game every frame. `effects`: the device has room for them. */
  readonly moment: Moment & { effects: boolean } = { sun: new THREE.Vector3(0, 1, 0), night: 0, haze: 0, motion: false, effects: true };

  private constructor(readonly pack: AssetPack, readonly materials: Materials, json: CityJson, readonly quality: Quality) {
    this.city = new CityRenderer(pack, materials, json, quality);
    this.vehicles = new VehicleRenderer(pack, materials, quality);
    this.contact = this.vehicles.contact;
    this.shutters = new Shutters(pack, materials, json, quality);
    this.far = createFarCity(json, materials.env, this.city.farRange, QUALITY[quality].city.roofs);
    this.houses = new HouseRenderer(materials, json, quality);
    this.wires = createWires(json);
    this.fields = new Fields(pack, materials, json, quality);
    this.pools = new NightLights(json, materials.env, quality);
    this.tiles = this.ground();
    this.scene.add(this.tiles, this.city.group, this.city.street.group, this.city.grand.group, this.city.shadowGroup, this.houses.group, this.houses.distant, this.vehicles.group, this.far, this.wires, this.fields.group, this.pools.mesh, this.pools.cones, this.contact.mesh, this.shutters.mesh);
    // Nothing here has a place of its own: instances carry theirs. A scene that updates itself makes three.js recompute every object in it, every frame.
    this.scene.traverse((o) => { o.matrixAutoUpdate = false; });
    const { screen } = QUALITY[quality];
    this.mirror = screen.mirror > 0 ? new Mirror(screen.mirror, materials.mirror, [this.tiles, this.far, this.houses.distant, this.fields.group, this.pools.mesh, this.pools.cones, this.contact.mesh], ['fx-sky']) : null;
    this.post = screen.bloom > 0 ? new Post(screen) : null;
  }

  /** Loads what the chosen level needs before the game can start. loadDetails() brings the rest. */
  static async load(base: string, town: Town, quality: Quality, anisotropy: number, form: BlockForm, onProgress: (r: number) => void): Promise<WorldRenderer> {
    const files = new Downloads(base, town.manifest.sizes, onProgress), pack = new AssetPack(town.manifest);
    const [tex] = await Promise.all([loadTextures(files, quality, anisotropy, form), pack.load(files, binsFor(quality).first)]);
    return new WorldRenderer(pack, new Materials(tex, quality), town.json, quality);
  }

  /** Detailed landmarks and sharp goods, while people play already. Until then landmarks show their simple form. */
  async loadDetails(base: string, form: BlockForm): Promise<void> {
    const files = new Downloads(base, this.pack.manifest.sizes), { goods } = this.materials.tex;
    await this.pack.load(files, binsFor(this.quality).later);
    if (form && goods instanceof THREE.CompressedTexture) await sharpen(goods, files, GOODS.name, form);
  }

  /** Plants, stones and litter need to know roads and walls, which are ready only after the world has loaded. */
  addCover(json: CityJson, city: CityService, walls: CollisionService): void {
    this.cover = new CoverRenderer(new GroundCover(city, walls, [...landmarkLots(json, this.pack), ...bazaarLots(json)]), this.materials, this.quality);
    this.scene.add(this.cover.mesh);
  }

  /** What differs between the story and a battle. */
  setBattle(on: boolean): void { this.fields.setCut(on); }

  update(camera: THREE.PerspectiveCamera, focusX: number, focusZ: number, minutes: number): void {
    camera.updateMatrixWorld();
    const at = camera.position, { far, wires } = QUALITY[this.quality].city, haze = this.haze();
    this.houses.update(at);
    if (this.city.update(camera)) { this.contact.begin(); this.city.addContact(this.contact, at.x, at.z); this.houses.addContact(this.contact, at.x, at.z); this.contact.keep(); } else this.contact.again();
    this.tiles.show(at, haze, toBox); this.far.show(at, far, toHouses); this.wires.show(at, wires, toSphere);
    this.fields.update(at, haze);
    this.cover?.update(camera.position.x, camera.position.y, camera.position.z);
    this.pools.update(focusX, focusZ);
    this.materials.env.uTrade.value = tradeAt(minutes);
    this.shutters.update(camera.position.x, camera.position.z, minutes);
  }

  /** Shadow casters differ from what the camera sees; they are on a layer of their own (SHADOW_LAYER). */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, x: number, z: number, dt = 0): void {
    this.contact.end();
    const map = renderer.shadowMap;
    map.autoUpdate = false;
    if (QUALITY[this.quality].shadow.live) {
      this.city.updateShadows(x, z);
      // On a struggling device the shadows move every second frame.
      map.needsUpdate = this.detail === 1 || (this.frame++ & 1) === 0;
    } else if (Math.hypot(x - this.shadowAt.x, z - this.shadowAt.y) > SHADOW_STEP || ++this.frame > SHADOW_FRAMES) {
      this.shadowAt.set(x, z); this.frame = 0; this.city.updateShadows(x, z); map.needsUpdate = true;
    }
    const { moment } = this;
    this.mirror?.render(renderer, this.scene, camera, this.materials.env.uWet.value, moment.effects);
    renderer.render(this.scene, camera);
    if (moment.effects) this.post?.render(renderer, camera, moment, dt); else this.post?.skip();
  }

  /** Simpler models when the device is slow, see PerformanceGuard. */
  setDetail(k: number): void { this.detail = k; this.city.setDetail(k); this.vehicles.setDetail(k); }

  /** Metres from which the fog hides ground and crops completely. They are always below the horizon, where sky and fog have one colour. */
  private haze(): number { const { fog } = this.scene; return fog instanceof THREE.FogExp2 && fog.density > 0 ? HIDDEN / fog.density : 1e6; }

  /** Drawn after everything solid, so that ground hidden behind walls costs nothing. Shading it is the dearest part of a pixel. */
  private ground(): StillGroup {
    const g = new StillGroup(), mat = this.materials.ground();
    for (const n of this.pack.names('GROUND_')) { const m = new THREE.Mesh(this.pack.geometry(n), mat); m.receiveShadow = true; m.renderOrder = 2; g.put(m); }
    return g;
  }
}
