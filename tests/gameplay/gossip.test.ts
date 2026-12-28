import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GameEvents } from '../../src/core/contracts';
import { hasVoice, voiceId } from '../../src/data/voices';
import { OVERHEARD, OVERHEARD_UR, REMARKS, REMARKS_UR, SHOUTS_SD, TALKS } from '../../src/gameplay/content/overheard';
import { makeSim, moveTo, quiet, run, type Rig } from './helpers';

type Heard = NonNullable<GameEvents['overheard']>;
function listen(rig: Rig): (Heard | null)[] { const out: (Heard | null)[] = []; rig.events.on('overheard', (e) => { out.push(e); }); return out; }
const split = (l: (Heard | null)[]): Heard[][] => l.reduce<Heard[][]>((out, e) => { if (e) out.at(-1)!.push(e); else out.push([]); return out; }, [[]]);
/** Beside two men who stand together. */
function nearFriends(seed = 7, voiceLang: 'ur' | 'sd' = 'sd'): Rig {
  const rig = quiet(makeSim({ seed, voiceLang })), w = rig.sim.world, at = w.places.stand('station');
  moveTo(rig, at.x, at.z); run(rig, 1);
  const rings = w.people.anchors.list, n = w.people.list.find((p) => rings[p.anchor]?.kind === 'traveller' && !rings[p.anchor]!.women)!;
  expect(n).toBeDefined();
  moveTo(rig, n.pose.x + 3, n.pose.z);
  return rig;
}

describe('overheard conversations', () => {
  it('have at least two recorded readers for every sentence, in three languages', () => {
    for (const line of [...OVERHEARD, ...REMARKS].flatMap((t) => t.lines).concat(TALKS.flat(), Object.values(SHOUTS_SD).flat())) {
      const ids = [1, 2, 3, 4, 5].map((k) => voiceId(`sd${k}`, line.en)).filter((id) => hasVoice(id, 'sd'));
      expect(ids.length, line.en).toBeGreaterThanOrEqual(2);
      for (const id of ids) expect(existsSync(`public/assets/voice/sd/${id}.mp3`), id).toBe(true);
      expect(line.ur && line.sd).toBeTruthy();
    }
  });
  it('have their recordings in Urdu, spoken by men and women', () => {
    for (const t of [...OVERHEARD_UR, ...REMARKS_UR]) t.lines.forEach((l, i) => {
      const id = voiceId(`${t.key}${'ab'[i % 2]}`, l.en);
      expect(hasVoice(id, 'ur') && existsSync(`public/assets/voice/ur/${id}.mp3`), id).toBe(true);
    });
    for (const sex of ['m', 'f'] as const) for (const set of [OVERHEARD_UR, REMARKS_UR]) expect(set.filter((t) => t.cast?.[0] === sex).length).toBeGreaterThanOrEqual(8);
  });
  it('are in the language that was chosen', () => {
    for (const [lang, known] of [['ur', [...OVERHEARD_UR, ...REMARKS_UR]], ['sd', [...OVERHEARD, ...REMARKS]]] as const) {
      const rig = nearFriends(7, lang), heard = listen(rig);
      run(rig, 60);
      const lines = heard.filter((e) => e !== null), all = known.flatMap((t) => t.lines);
      expect(lines.length).toBeGreaterThan(5);
      for (const e of lines) { expect(all).toContain(e.text); expect(hasVoice(e.voice, lang), e.voice).toBe(true); }
    }
  });
  it('let the player speak Sindhi with men in the street', () => {
    const rig = nearFriends(), w = rig.sim.world, lines: NonNullable<GameEvents['dialogue']>[] = [];
    rig.events.on('dialogue', (e) => { if (e) lines.push(e); });
    const n = w.people.list.find((p) => p.char === 'man_a' || p.char === 'man_b' || p.char === 'man_cap')!;
    for (const talk of TALKS) {
      w.street.near = n; n.state = 'stand'; lines.length = 0;
      expect(w.street.start()).toBe(true);
      for (let i = 0; i < 10 && w.dialogue.active; i++) { rig.intents.emit('skipDialogue', {}); w.dialogue.step(1 / 60); }
      expect(lines.map((e) => e.text)).toEqual(talk);
      lines.forEach((e, i) => { expect(hasVoice(e.voice, 'sd'), e.voice).toBe(true); expect(e.voice.startsWith('sd3_')).toBe(i % 2 === 1); });
    }
  });
  it('go line by line between two people with different voices', () => {
    const rig = nearFriends(), heard = listen(rig);
    run(rig, 60);
    const talk = split(heard).find((t) => t.length > 1)!;
    expect(talk.length).toBeGreaterThanOrEqual(3);
    expect(OVERHEARD.some((t) => t.lines.length === talk.length && t.lines.every((l, i) => l === talk[i]!.text))).toBe(true);
    talk.forEach((e, i) => { if (i) expect(e.actor).not.toBe(talk[i - 1]!.actor); });
    const voiceOf = (e: Heard): string => e.voice.split('_')[0]!;
    talk.forEach((e, i) => { if (i) expect(voiceOf(e)).not.toBe(voiceOf(talk[i - 1]!)); });
  });
  it('stop when the player leaves', () => {
    const rig = nearFriends(), w = rig.sim.world;
    run(rig, 20, () => w.gossip.active);
    expect(w.gossip.active).toBe(true);
    w.player.teleport(w.player.pos.x + 30, w.player.pos.z, 0, w.player.pos.y);
    run(rig, 0.1);
    expect(w.gossip.active).toBe(false);
  });
});

describe('a walk through town', () => {
  it.each([['ur', 1], ['sd', 1], ['ur', 0.4], ['sd', 0.4]] as const)('is full of voices (%s, density %s)', { timeout: 60_000 }, (voiceLang, density) => {
    for (const place of ['station', 'shahi_bazaar']) {
      let talk = 0, ticks = 0;
      for (const seed of [1, 2, 3]) {
        const rig = quiet(makeSim({ seed, density, voiceLang })), w = rig.sim.world, at = w.places.stand(place);
        moveTo(rig, at.x, at.z);
        let node = w.roads.randomNodeNear(at.x, at.z, 5, 40, w.rng.next), before = -1;
        for (let i = 0; i < 100 * 60; i++) {
          const p = w.player.pos;
          let to = w.roads.nodePosition(node);
          if (Math.hypot(to.x - p.x, to.z - p.z) < 3 || i % 1500 === 1499) {
            const all = w.roads.edgesFrom(node), on = all.filter((e) => e.b !== before);
            before = node; node = (on[i % Math.max(1, on.length)] ?? all[0]!).b; to = w.roads.nodePosition(node);
          }
          rig.input.camYaw = Math.atan2(to.x - p.x, to.z - p.z); rig.input.moveY = 1;
          rig.sim.step(rig.input); ticks++;
          if (w.gossip.active) talk++;
        }
      }
      process.stdout.write(`${place}, ${voiceLang}, density ${density}: talk is heard ${Math.round((talk / ticks) * 100)}% of the walk\n`);
      expect(talk / ticks, place).toBeGreaterThan(0.1);
    }
  });
});

describe('street scenes', () => {
  it('bring groups that arrive complete', () => {
    const rig = nearFriends(), w = rig.sim.world, rings = w.people.anchors.list, sizes = new Map<number, number>();
    for (const n of w.people.list) { const r = rings[n.anchor]?.ring; if (r) sizes.set(r, (sizes.get(r) ?? 0) + 1); }
    expect([...sizes.values()].filter((v) => v >= 2).length).toBeGreaterThanOrEqual(2);
  });
  it('let walkers wave, meet and walk on', () => {
    const rig = quiet(makeSim({ seed: 3 })), w = rig.sim.world, at = w.places.stand('shahi_bazaar');
    moveTo(rig, at.x, at.z);
    let met = 0, waved = 0, close = 0, parted = 0; const seen = new Set<number>();
    run(rig, 240, () => {
      for (const n of w.people.list) {
        if (n.state === 'talk' && n.greet > 0) { if (!seen.has(n.id)) { seen.add(n.id); met++; } if (n.anim === 'wave') waved++; }
        else if (seen.has(n.id) && n.partner && Math.hypot(n.pose.x - n.partner.pose.x, n.pose.z - n.partner.pose.z) < 1.3) close++;
        else if (seen.has(n.id) && n.state === 'walk') parted++;
      }
    });
    process.stdout.write(`people who met a friend in four minutes: ${met}\n`);
    expect(met).toBeGreaterThanOrEqual(2);
    expect(Math.min(waved, close, parted)).toBeGreaterThan(0);
  });
});
