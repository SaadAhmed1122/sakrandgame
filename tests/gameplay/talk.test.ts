import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MISSIONS, SHOP_MISSIONS } from '../../src/data/missions';
import { guideVoice, hasVoice, voiceId, voiceSeconds } from '../../src/data/voices';
import { COMMS } from '../../src/gameplay/content/battle';
import { CALLS, CHATS, GUIDE, SHOUTS } from '../../src/gameplay/content/street';
import type { LineDef } from '../../src/gameplay/missionTypes';
import { makeSim, type Rig } from './helpers';

/** Every line that anyone can say, found by walking through the content. */
function linesIn(value: unknown, out: LineDef[] = []): LineDef[] {
  if (Array.isArray(value)) for (const v of value) linesIn(v, out);
  else if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o['who'] === 'string' && o['text']) out.push(o as unknown as LineDef); else for (const v of Object.values(o)) linesIn(v, out);
  }
  return out;
}
const run = (rig: Rig, seconds: number): void => { for (let i = 0; i < seconds * 60; i++) rig.sim.step(rig.input); };
const press = (rig: Rig): void => { rig.input.interact = true; rig.sim.step(rig.input); rig.input.interact = false; };

/** A player standing in front of somebody, with the story out of the way. */
function meeting(): Rig {
  const rig = makeSim(), w = rig.sim.world;
  w.missions.completed.add(MISSIONS[0]!.id);
  run(rig, 3);
  w.dialogue.stop(); w.tasks.stop();
  // The nearest one: a jump of more than 60 m would fill the streets anew.
  const far = (p: (typeof w.people.list)[number]): number => Math.hypot(p.pose.x - w.player.pos.x, p.pose.z - w.player.pos.z);
  const n = w.people.list.filter((p) => p.state === 'walk' || p.state === 'stand').sort((a, b) => far(a) - far(b))[0]!;
  w.player.teleport(n.pose.x + 1.2, n.pose.z, 0, n.pose.y);
  run(rig, 0.05);
  return rig;
}

describe('recorded speech', () => {
  const lines = linesIn([MISSIONS, SHOP_MISSIONS, CHATS, SHOUTS, CALLS, GUIDE, COMMS]);
  it('covers every line in three languages, with the file in place', () => {
    expect(lines.length).toBeGreaterThan(180);
    const missing = lines.map((l) => voiceId(l.who, l.text.en)).flatMap((id) => (['ur', 'en', 'sd'] as const).filter((l) => !hasVoice(id, l) || !existsSync(`public/assets/voice/${l}/${id}.mp3`)).map((l) => `${l}/${id}`));
    expect(missing).toEqual([]);
    expect(lines.filter((l) => !l.text.sd).map((l) => l.text.en)).toEqual([]);
  });
  it('has every sentence of the route guide', () => { for (const id of Object.keys(GUIDE) as (keyof typeof GUIDE)[]) expect(voiceSeconds(guideVoice(id))).toBeGreaterThan(0.4); });
  it('leaves each line on screen for as long as its recording', () => {
    const rig = makeSim();
    run(rig, 12);
    const said = rig.log.flatMap((e) => (e.type === 'dialogue' && e.payload ? [e.payload] : []));
    expect(said.length).toBeGreaterThan(0);
    for (const d of said) expect(d.seconds).toBeGreaterThan(voiceSeconds(d.voice));
  });
});

describe('talking in the street', () => {
  it('stops the person, who faces the player and then goes on', () => {
    const rig = meeting(), w = rig.sim.world;
    const n = w.street.near!;
    expect(n).not.toBeNull();
    expect(rig.sim.view.hud.prompt?.action).toBe('interact');
    press(rig);
    expect(w.dialogue.active).toBe(true);
    expect(n.state).toBe('chat');
    run(rig, 1);
    const p = w.player.pos, facing = Math.atan2(p.x - n.pose.x, p.z - n.pose.z);
    expect(Math.cos(n.pose.yaw - facing)).toBeGreaterThan(0.95);
    for (let i = 0; i < 12 && w.dialogue.active; i++) { press(rig); run(rig, 0.1); }
    run(rig, 0.2);
    expect(w.dialogue.active).toBe(false);
    expect(n.state).not.toBe('chat');
  });
  it('ends when the player walks away', () => {
    const rig = meeting(), w = rig.sim.world;
    press(rig);
    w.player.teleport(w.player.pos.x + 9, w.player.pos.z, 0, w.player.pos.y);
    run(rig, 0.1);
    expect(w.dialogue.active).toBe(false);
  });
});

describe('phone calls', () => {
  const ring = (rig: Rig): void => { for (let i = 0; i < 90 && !rig.sim.world.calls.ringing; i++) run(rig, 1); };
  it('wait for free time, and a missed call costs nothing', () => {
    const rig = makeSim(), w = rig.sim.world;
    run(rig, 80);
    expect(w.calls.ringing).toBeNull(); // the first mission is running
    w.dialogue.stop(); w.tasks.stop(); w.missions.abort();
    const free = meeting();
    ring(free);
    expect(free.sim.world.calls.ringing).not.toBeNull();
    const money = free.sim.world.economy.money;
    run(free, 16);
    expect(free.sim.world.calls.ringing).toBeNull();
    expect(free.sim.world.economy.money).toBe(money);
  });
  it.each(CALLS.map((c) => c.activity))('%s: answering plays the caller and starts the work', (id) => {
    const rig = meeting(), w = rig.sim.world;
    w.calls.ringing = CALLS.find((c) => c.activity === id)!;
    rig.intents.emit('answerCall', { accept: true });
    expect(w.dialogue.line?.phone).toBe(true);
    for (let i = 0; i < 6 && w.dialogue.active; i++) { press(rig); run(rig, 0.1); }
    expect(w.activities.active?.id).toBe(id);
  });
  it('sends someone who is driving to the pick-up first', () => {
    const rig = meeting(), w = rig.sim.world, p = w.places.stand('bus_stop');
    const at = w.roads.nearestOnRoad(p.x, p.z), v = w.vehicles.spawn('sedan', at.x, at.y, at.z, at.yaw, 'parked');
    w.player.driving.takeSeat(v);
    w.activities.start('courier_harmain', true);
    expect(w.tasks.objective?.type).toBe('drive_to');
  });
});

describe('route while the map is open', () => {
  it('appears at once, without a step of the game', () => {
    const rig = meeting(), at = rig.sim.world.city.placeRoadside('dargah');
    rig.intents.emit('setWaypoint', { x: at.x, z: at.z });
    expect(rig.sim.view.hud.route.length).toBeGreaterThan(5);
    rig.intents.emit('setWaypoint', null);
    expect(rig.sim.view.hud.route.length).toBe(0);
  });
});
