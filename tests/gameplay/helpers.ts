import { readFileSync } from 'node:fs';
import { createBus } from '../../src/core/bus';
import type { CityJson, CityService, CollisionService, Difficulty, GameEvents, InputFrame, Intents, RoadGraphService, Settings } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { createRoadGraph } from '../../src/engine/roadGraph';
import { Simulation } from '../../src/gameplay/simulation';
import { idleInput } from '../../src/gameplay/world';
import { createCity } from '../../src/world/cityData';
import { addCityColliders } from '../../src/world/colliders';

interface Statics { city: CityService; collision: CollisionService; roads: RoadGraphService }
let statics: Statics | null = null;

/** The real city, built once per test file. */
export function realCity(): Statics {
  if (statics) return statics;
  const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson;
  const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) as { colliders: Parameters<typeof addCityColliders>[1] };
  const collision = createCollision();
  addCityColliders(json, manifest.colliders, collision);
  statics = { city: createCity(json), collision, roads: createRoadGraph(json) };
  return statics;
}

export type Recorded = { [K in keyof GameEvents]: { type: K; payload: GameEvents[K]; tick: number } }[keyof GameEvents];
const RECORDED: readonly (keyof GameEvents)[] = [
  'toast', 'moneyChanged', 'starsChanged', 'busted', 'bribeOffer', 'missionStarted', 'missionCompleted', 'missionFailed', 'chapterStarted', 'activityFinished',
  'collectible', 'achievement', 'minigame', 'shop', 'knockdown', 'playerVehicle', 'photo', 'fireworks', 'districtEntered', 'dialogue', 'footstep',
];

export interface Rig { sim: Simulation; input: InputFrame; log: Recorded[]; intents: ReturnType<typeof createBus<Intents>>; events: ReturnType<typeof createBus<GameEvents>> }

export function makeSim(o: { seed?: number; density?: number; difficulty?: Difficulty; voiceLang?: Settings['voiceLang'] } = {}): Rig {
  const events = createBus<GameEvents>(), intents = createBus<Intents>(), log: Recorded[] = [];
  const sim = new Simulation({ ...realCity(), events, intents, difficulty: o.difficulty ?? 'normal', seed: o.seed ?? 7, density: o.density ?? 1, voiceLang: () => o.voiceLang ?? 'ur' });
  for (const type of RECORDED) events.on(type, (payload) => { log.push({ type, payload, tick: sim.world.tick } as Recorded); });
  return { sim, input: idleInput(), log, intents, events };
}

/** Steps with the rig's current input; one-tick keys are released after the first step. */
export function run(rig: Rig, seconds: number, each?: () => boolean | void): void {
  const n = Math.round(seconds * 60), i = rig.input;
  for (let k = 0; k < n; k++) {
    rig.sim.step(i);
    i.interact = i.enterExit = i.jump = i.lights = i.radioNext = false;
    if (each?.()) return;
  }
}

/** Keeps the story from starting, for tests about something else. */
export function quiet(rig: Rig): Rig {
  rig.sim.world.missions.step(2);
  rig.sim.world.missions.abort();
  rig.log.length = 0;
  return rig;
}

export function moveTo(rig: Rig, x: number, z: number, yaw = 0): void {
  const p = rig.sim.world.places.free(x, z);
  rig.sim.world.player.teleport(p.x, p.z, yaw, p.y);
}

export const of = <K extends keyof GameEvents>(rig: Rig, type: K): GameEvents[K][] => rig.log.filter((e) => e.type === type).map((e) => e.payload as GameEvents[K]);
