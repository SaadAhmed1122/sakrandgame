import { expect, test } from 'vitest';
import type { Localized } from '../../src/core/contracts';
import { VEHICLES } from '../../src/data/balance';
import { ACTORS, CHAPTERS, MISSIONS, SHOP_MISSIONS } from '../../src/data/missions';
import { sampleRoute } from '../../src/gameplay/routes';
import type { Objective } from '../../src/gameplay/missionTypes';
import { makeSim, of, quiet, realCity, run } from './helpers';

const places = (o: Objective): readonly string[] => {
  switch (o.type) {
    case 'deliver': case 'photo': return o.places;
    case 'checkpoints': return o.route;
    case 'follow': return o.path;
    case 'escort': return o.stops.map((s) => s.place);
    case 'wait': case 'survive': case 'lose_wanted': return [];
    default: return [o.place];
  }
};
const full = (t: Localized, ...langs: ('en' | 'ur' | 'sd')[]): void => { for (const l of langs) expect((t[l] ?? '').trim().length, `${t.en} (${l})`).toBeGreaterThan(0); };

test('there are 25 missions in 7 chapters that use all 14 objective types', () => {
  expect(MISSIONS.length).toBe(25);
  expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(25);
  expect(CHAPTERS.map((c) => c.chapter)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(MISSIONS.map((m) => m.chapter)).toEqual([...MISSIONS.map((m) => m.chapter)].sort((a, b) => a - b));
  expect(new Set(MISSIONS.flatMap((m) => m.objectives.map((o) => o.type))).size).toBe(14);
});

test.each([...MISSIONS, ...SHOP_MISSIONS])('$id is well formed', (m) => {
  const { city, roads } = realCity();
  full(m.title, 'en', 'ur', 'sd');
  city.place(m.place);
  expect(m.reward).toBeGreaterThan(0);
  const talk = m.objectives.flatMap((o) => (o.type === 'talk' ? o.dialogue : []));
  for (const l of [...m.intro, ...m.outro, ...m.objectives.flatMap((o) => o.lines ?? []), ...talk]) { full(l.text, 'en', 'ur'); expect(l.who === 'you' || l.who in ACTORS, l.who).toBe(true); }
  // Lines of the first objective would cut off the introduction.
  if (m.intro.length > 0) expect(m.objectives[0]!.lines ?? []).toEqual([]);
  for (const o of m.objectives) {
    full(o.text, 'en', 'ur', 'sd');
    for (const id of places(o)) { const at = city.placeRoadside(id); expect(roads.nearestOnRoad(at.x, at.z).edge, id).not.toBeNull(); }
    if (o.time !== undefined) expect(o.time).toBeGreaterThan(20);
    if (o.type === 'enter_vehicle') expect(o.vehicle in VEHICLES).toBe(true);
    if (o.type === 'collect') expect(realCity().city.json).toBeDefined();
    if (o.type === 'escort') expect(o.stops.reduce((n, s) => n + (s.kind === 'pickup' ? s.count : -s.count), 0)).toBe(0);
    if (o.type === 'follow' || o.type === 'talk') expect(o.actor in ACTORS).toBe(true);
    if (o.type === 'checkpoints') expect(sampleRoute(makeSimWorld(), o.route, o.count, o.trim).length).toBe(o.count);
  }
});

let shared: ReturnType<typeof makeSim> | null = null;
const makeSimWorld = (): ReturnType<typeof makeSim>['sim']['world'] => (shared ??= makeSim({ density: 0.2 })).sim.world;

test('the story unlocks one mission at a time', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  for (const m of MISSIONS) {
    const list = rig.sim.missions().filter((l) => l.chapter <= 7);
    expect(list.filter((l) => l.status === 'available').map((l) => l.id)).toEqual([m.id]);
    const later = list.find((l) => l.status === 'locked');
    if (later) { rig.intents.emit('startMission', { id: later.id }); expect(w.missions.active).toBeNull(); }
    w.missions.completed.add(m.id);
  }
  expect(w.missions.finished).toBe(true);
  expect(w.missions.next).toBeNull();
});

test('the first mission opens by itself, can be aborted and started again', () => {
  const rig = makeSim({ density: 0.2 });
  run(rig, 2);
  expect(of(rig, 'missionStarted').map((e) => e.id)).toEqual(['c1_m1']);
  expect(of(rig, 'chapterStarted').map((e) => e.chapter)).toEqual([1]);
  expect(rig.sim.view.hud.mission).not.toBeNull();
  rig.intents.emit('abortMission', {});
  expect(of(rig, 'missionFailed').length).toBe(1);
  expect(rig.sim.missions()[0]!.status).toBe('available');
  rig.intents.emit('startMission', { id: 'c1_m1' });
  expect(rig.sim.missions()[0]!.status).toBe('active');
});
