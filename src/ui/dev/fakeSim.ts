import { intents } from '../../core/bus';
import { makePose, type AnimId, type CharacterId, type CityService, type ClockSnapshot, type HudSnapshot, type InputFrame, type MarkerView, type MissionListItem, type NpcView, type PlayerView, type RoadGraphService, type SaveData, type SimulationApi, type SimView, type VehicleId, type VehicleView } from '../../core/contracts';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const npc = (id: number, char: CharacterId, x: number, z: number, yaw: number, anim: AnimId): NpcView => ({ id, char, cloth: id % 4, pose: makePose(x, 0, z, yaw), anim, animRate: 1, visible: true, carrying: null });
const car = (id: number, type: VehicleId, x: number, z: number, yaw: number): VehicleView => ({
  id, type, paint: id % 5, variant: 0, pose: makePose(x, 0, z, yaw), trailer: type === 'tractor_trolley' ? makePose(x - Math.sin(yaw) * 5.6, 0, z - Math.cos(yaw) * 5.6, yaw) : null, loaded: 1, speed: 0, steer: 0, wheelSpin: 0, swayPitch: 0, swayRoll: 0, lights: false, braking: false, beacon: false, horn: false, health: 1, driver: 'man_a', passengers: 0, parked: false,
});

/** A stand-in simulation for looking at screens: one street, a few vehicles, and values that the bench sets by hand. */
export class FakeSim implements SimulationApi {
  readonly player: Mutable<PlayerView>;
  readonly vehicles: VehicleView[];
  readonly npcs: NpcView[];
  readonly markers: MarkerView[] = [];
  readonly hud: HudSnapshot;
  readonly clock: ClockSnapshot = { day: 3, minutes: 12 * 60 + 20, night: 0, weather: 'clear', weatherBlend: 1, outage: false };
  readonly view: SimView;
  moving = true;

  constructor(private readonly city: CityService, private readonly roads: RoadGraphService) {
    const at = city.placeRoadside('station'), target = city.placeRoadside('bughio_market'), side = (d: number): [number, number] => [at.x - Math.cos(at.yaw) * d, at.z + Math.sin(at.yaw) * d];
    const [px, pz] = side(4.5);
    this.player = { ...npc(0, 'player', px, pz, at.yaw, 'idle'), vehicleId: null, stamina: 0.7, health: 0.9, onFoot: true };
    this.vehicles = (['rickshaw', 'truck', 'motorbike', 'bus', 'tractor_trolley', 'police_pickup'] as const).map((type, i) => {
      const s = i === 0 ? 0 : 16 + i * 13, lane = i % 2 ? 2.2 : -2.2;
      return car(i + 1, type, at.x + Math.sin(at.yaw) * s + Math.cos(at.yaw) * lane, at.z + Math.cos(at.yaw) * s - Math.sin(at.yaw) * lane, at.yaw + (i % 2 ? Math.PI : 0));
    });
    this.npcs = (['elder', 'man_ajrak', 'woman_a', 'vendor'] as const).map((c, i) => { const [x, z] = side(5.5 + (i % 2)); return npc(10 + i, c, x + Math.sin(at.yaw) * (5 + i * 3), z + Math.cos(at.yaw) * (5 + i * 3), at.yaw + i, i === 3 ? 'talk' : 'idle'); });
    this.hud = {
      money: 14250, stars: 0, evading: false, district: null, health: 0.9, stamina: 0.7, prompt: null, vehicle: null, mission: null,
      route: roads.findPath(this.player.pose, target), target, activity: null, busted: 0,
    };
    this.view = { player: this.player, vehicles: this.vehicles, npcs: this.npcs, loose: [], markers: this.markers, hud: this.hud, clock: this.clock };
    intents.on('setWaypoint', (p) => { this.hud.target = p ? { x: p.x, y: 0, z: p.z } : null; this.hud.route = p ? this.roads.findPath(this.player.pose, { x: p.x, y: 0, z: p.z }) : []; });
  }

  /** Put the player at a place, facing `turn` radians away from the road direction. */
  go(place: string, turn = 0): void {
    const at = this.city.placeRoadside(place), p = this.player.pose;
    Object.assign(p, makePose(at.x, this.city.groundHeight(at.x, at.z), at.z, at.yaw + turn));
    this.hud.district = this.city.districtAt(at.x, at.z);
  }

  drive(type: VehicleId, kmh: number): void {
    const v = this.vehicles[0]!, p = this.player.pose;
    Object.assign(v, { type, speed: kmh / 3.6, lights: this.clock.night > 0.4 });
    Object.assign(v.pose, makePose(p.x, p.y, p.z, p.yaw));
    this.player.vehicleId = v.id; this.player.onFoot = false; this.player.visible = false;
    this.hud.vehicle = { type, kmh, rpm: 2400, fuel: 0.62, health: 0.8, radio: 1 };
  }

  walk(): void { this.player.vehicleId = null; this.player.onFoot = true; this.player.visible = true; this.hud.vehicle = null; }

  step(input: InputFrame): void {
    if (!this.moving) return;
    this.clock.minutes = (this.clock.minutes + 1 / 60) % 1440;
    const p = this.player.pose, v = this.player.vehicleId === null ? null : this.vehicles[0]!;
    const speed = v ? v.speed : Math.hypot(input.moveX, input.moveY) * 3;
    for (const o of v ? [p, v.pose] : [p]) {
      o.px = o.x; o.pz = o.z; o.pyaw = o.yaw; o.py = o.y;
      if (!v && speed) o.yaw = input.camYaw + Math.atan2(-input.moveX, input.moveY);
      o.x += (Math.sin(o.yaw) * speed) / 60; o.z += (Math.cos(o.yaw) * speed) / 60;
      o.y = this.city.groundHeight(o.x, o.z);
    }
    if (v) { v.wheelSpin += speed / 60 / 0.3; v.horn = input.horn; } else this.player.anim = speed ? 'run' : 'idle';
  }

  missions(): readonly MissionListItem[] {
    const m = (id: string, chapter: number, en: string, ur: string, status: MissionListItem['status'], reward: number): MissionListItem => ({ id, chapter, title: { en, ur }, status, place: 'station', reward });
    return [
      m('c1_m1', 1, 'Home Again', 'پھر گھر', 'done', 500), m('c1_m2', 1, "Amma's List", 'اماں کی فہرست', 'done', 800), m('c2_m1', 2, 'Rickshaw Rozi', 'رکشہ روزی', 'active', 1200),
      m('c2_m2', 2, 'Bus Stop Rush', 'بس اسٹاپ کا رش', 'available', 1500), m('c3_m1', 3, 'Cane Season', 'گنے کا موسم', 'locked', 2000), m('c3_m2', 3, 'The Queue', 'قطار', 'locked', 1500),
    ];
  }
  stats(): Readonly<Record<string, number>> { return { walked: 5320, driven: 48100, top_speed: 92, earned: 23800, missions: 5, time: 7421 }; }
  save(): SaveData { return { version: 1, savedAt: Date.now(), difficulty: 'normal', clock: { day: this.clock.day, minutes: this.clock.minutes, weather: this.clock.weather }, player: { ...this.player.pose, health: 1 }, sections: { economy: { money: this.hud.money }, missions: { chapter: 3 } } }; }
  load(): void { /* the bench has nothing to restore */ }
  dispose(): void { /* nothing held */ }
}
