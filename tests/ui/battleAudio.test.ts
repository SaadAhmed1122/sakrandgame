import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleSounds } from '../../src/audio/battle';
import { VoiceTable } from '../../src/audio/battle/bank';
import { HUM_FROM, doppler, humLevel } from '../../src/audio/battle/beds';
import { MOST_CUES, createCues } from '../../src/audio/battle/cues';
import { Occlusion } from '../../src/audio/battle/occlusion';
import { RECIPES, SOUND_IDS } from '../../src/audio/battle/recipes';
import { LATEST, hear, lateBy, loudness, nearestPass, newHeard, panOf, toneAt, type Ear } from '../../src/audio/battle/space';
import { RATE, draw } from '../../src/audio/battle/synth';
import { Graph } from '../../src/audio/graph';
import type { NoiseEvent } from '../../src/core/battle';
import { createBus } from '../../src/core/bus';
import { makePose, type CollisionService, type GameEvents, type SimView, type VehicleView } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';

const ear = (yaw = 0, x = 0, z = 0): Ear => ({ x, y: 1.6, z, yaw });
const noise = (o: Partial<NoiseEvent> = {}): NoiseEvent => ({ kind: 'shot', x: 0, y: 1.4, z: 30, by: 2, gun: 'rifle', reach: 500, surface: null, gait: null, muffled: false, ...o });
/** A wall across z = 10. */
function wall(height: number): CollisionService {
  const c = createCollision();
  c.addBox({ x: 0, z: 10, hw: 20, hd: 0.5, yaw: 0, y0: 0, y1: height, vehiclesOnly: false });
  c.finalize();
  return c;
}

describe('sound in space', () => {
  it('gets quieter with distance and ends at its reach', () => {
    let last = Infinity;
    for (const d of [0, 20, 40, 100, 300, 499]) { const v = loudness(d, 500); expect(v).toBeLessThanOrEqual(last); expect(v).toBeGreaterThan(0); last = v; }
    expect(loudness(0, 500)).toBe(1); expect(loudness(500, 500)).toBe(0); expect(loudness(5, 0)).toBe(0);
    expect(toneAt(300)).toBeLessThan(1000); expect(toneAt(5)).toBeGreaterThan(15000);
  });
  it('is late by the speed of sound, but never too late to play by', () => {
    expect(lateBy(34.3)).toBeCloseTo(0.1); expect(lateBy(5000)).toBe(LATEST);
  });
  it('pans to the right-hand side (-cos yaw, sin yaw) for every direction of view', () => {
    for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.9]) {
      const e = ear(yaw, 12, -7), rx = -Math.cos(yaw) * 20, rz = Math.sin(yaw) * 20;
      expect(panOf(e, e.x + rx, e.z + rz)).toBeCloseTo(0.85); expect(panOf(e, e.x - rx, e.z - rz)).toBeCloseTo(-0.85);
      expect(panOf(e, e.x + Math.sin(yaw) * 20, e.z + Math.cos(yaw) * 20)).toBeCloseTo(0);
    }
    expect(panOf(ear(), 0, 1.6)).toBe(0);
  });
  it('is duller behind than in front', () => {
    const front = { ...hear(newHeard(), ear(), 0, 1.6, 30, 500, 0) }, back = hear(newHeard(), ear(), 0, 1.6, -30, 500, 0);
    expect(back.cutoff).toBeLessThan(front.cutoff); expect(back.gain).toBeLessThan(front.gain);
  });
  it('finds how close a bullet passes', () => {
    const p = { x: 0, y: 0, z: 0, metres: 0, along: 0 };
    nearestPass(p, { x: 3, y: 1.6, z: 100 }, { x: 3, y: 1.6, z: -100 }, ear());
    expect(p.metres).toBeCloseTo(3); expect(p.along).toBeCloseTo(100);
    nearestPass(p, { x: 0, y: 1.6, z: 100 }, { x: 0, y: 1.6, z: 40 }, ear());
    expect(p.metres).toBeCloseTo(40);
    nearestPass(p, { x: 5, y: 1.6, z: 0 }, { x: 5, y: 1.6, z: 0 }, ear());
    expect(p.metres).toBeCloseTo(5);
  });
});

describe('walls', () => {
  it('knows open, partly and fully blocked', () => {
    expect(new Occlusion(null).look(ear(), 0, 1.6, 30)).toBe(0);
    expect(new Occlusion(wall(8)).look(ear(), 0, 1.6, 5)).toBe(0);
    expect(new Occlusion(wall(2.5)).look(ear(), 0, 1.6, 30)).toBe(1);
    expect(new Occlusion(wall(8)).look(ear(), 0, 1.6, 30)).toBe(2);
  });
  it('makes blocked sound quieter and duller', () => {
    const at = (b: 0 | 1 | 2) => ({ ...hear(newHeard(), ear(), 0, 1.6, 30, 500, b) }), [open, part, full] = [at(0), at(1), at(2)];
    expect(part.gain).toBeLessThan(open.gain); expect(full.gain).toBeLessThan(part.gain);
    expect(part.cutoff).toBeLessThan(open.cutoff); expect(full.cutoff).toBeLessThan(part.cutoff);
  });
  it('casts at most four rays a frame and remembers what it saw', () => {
    const o = new Occlusion(wall(8));
    o.begin(0.016);
    for (let i = 0; i < 30; i++) o.look(ear(), i * 0.01, 1.6, 30);
    expect(o.rays).toBe(2);
    let asked = 0;
    for (let i = 0; i < 30; i++) if (o.look(ear(), i * 5 - 70, 1.6, 40) === null) asked++;
    expect(o.rays).toBeLessThanOrEqual(4); expect(asked).toBeGreaterThan(20);
  });
});

describe('voices', () => {
  it('never lets more sound than there is room for, and the louder one wins', () => {
    const t = new VoiceTable(3);
    expect([t.claim(0.5, 0, 0, 1), t.claim(0.2, 0, 0, 1), t.claim(0.9, 0, 0, 1)]).toEqual([0, 1, 2]);
    expect(t.claim(0.1, 0, 0, 1)).toBe(-1); expect(t.claim(0.4, 0, 0, 1)).toBe(1);
    expect(t.busy(0)).toBe(3); expect(t.busy(1.1)).toBe(0);
  });
  it('gives up a sound that is almost over first, and keeps room for long ones', () => {
    const t = new VoiceTable(3);
    t.claim(0.6, 0, 0, 1); t.claim(0.5, 0, 0, 10);
    expect(t.claim(0.2, 0.9, 0.9, 2, 2)).toBe(0); expect(t.busy(0.9)).toBe(2);
  });
});

describe('drawn sounds', () => {
  it('all stay within their level, start and end in silence, and repeat exactly', () => {
    for (const id of SOUND_IDS) {
      const d = draw(RECIPES[id], 5), peak = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      expect(peak, id).toBeCloseTo(RECIPES[id].peak, 3); expect(peak, id).toBeLessThan(1);
      expect(Math.abs(d[d.length - 9]!), id).toBeLessThan(0.02); expect(Math.abs(d[0]!), id).toBeLessThan(0.1);
      expect(d.length / RATE, id).toBeLessThan(2.7);
    }
    expect(draw(RECIPES.shot_rifle, 3)).toEqual(draw(RECIPES.shot_rifle, 3));
  });
  it('hums at the edge of the circle and bends a passing plane gently', () => {
    const blue = { x: 0, z: 0, r: 200 };
    expect(humLevel(0, 0, blue, false)).toBe(0); expect(humLevel(200 - HUM_FROM / 4, 0, blue, false)).toBeGreaterThan(humLevel(200 - HUM_FROM / 2, 0, blue, false)); expect(humLevel(260, 0, blue, true)).toBe(1);
    expect(doppler(-30)).toBeGreaterThan(1); expect(doppler(30)).toBeLessThan(1); expect(doppler(-1000)).toBe(1.09);
  });
});

// ---------------------------------------------------------------- the whole, on a stand-in for the browser

class FakeParam { value = 0; glides = false; setValueAtTime(v: number): void { this.value = v; this.glides = false; } setTargetAtTime(v: number): void { this.value = v; this.glides = true; } cancelScheduledValues(): void { /* nothing is planned */ } }
let wired = new Set<FakeNode>();
class FakeNode {
  readonly gain = new FakeParam(); readonly pan = new FakeParam(); readonly frequency = new FakeParam(); readonly Q = new FakeParam(); readonly playbackRate = new FakeParam();
  readonly threshold = new FakeParam(); readonly ratio = new FakeParam(); readonly attack = new FakeParam(); readonly release = new FakeParam(); readonly knee = new FakeParam();
  type = ''; loop = false; loopStart = 0; buffer: { duration: number } | null = null; onended: (() => void) | null = null; to: FakeNode | null = null; at = 0; ends = Infinity;
  connect(n: FakeNode): FakeNode { this.to = n; wired.add(this); return n; }
  disconnect(): void { this.to = null; wired.delete(this); }
  start(at = 0): void { this.at = Math.max(at, FakeContext.now); if (!this.loop && this.buffer) this.ends = this.at + this.buffer.duration; }
  stop(at = FakeContext.now): void { this.ends = Math.min(this.ends, at); }
}
class FakeContext {
  static now = 0;
  readonly sampleRate = 8000; readonly state = 'running'; readonly destination = new FakeNode();
  get currentTime(): number { return FakeContext.now; }
  private node(): FakeNode { return new FakeNode(); }
  createGain = this.node; createBiquadFilter = this.node; createStereoPanner = this.node; createDynamicsCompressor = this.node; createConvolver = this.node; createBufferSource = this.node;
  createBuffer(_c: number, n: number, rate: number): { duration: number; getChannelData: () => Float32Array; copyToChannel: () => void } { const d = new Float32Array(n); return { duration: n / rate, getChannelData: () => d, copyToChannel: () => undefined }; }
}
function pass(seconds: number): void {
  FakeContext.now += seconds;
  for (const n of [...wired]) if (n.ends <= FakeContext.now) { const f = n.onended; n.onended = null; f?.(); }
}

const view = (o: { battle?: boolean } = {}): SimView => ({
  player: { id: 1, char: 'player', pose: makePose() }, vehicles: [], npcs: [], fighters: [{ id: 2, char: 'woman_a', pose: makePose(8, 0, 0) }],
  clock: { day: 1, minutes: 600, night: 0, weather: 'clear', weatherBlend: 0, outage: false },
  ...(o.battle === false ? {} : { battle: { planes: [], zone: { blue: { x: 0, z: 0, r: 600 } }, me: { mode: 'ground', outside: false, stunned: 0 } } }),
}) as unknown as SimView;

describe('battle sounds', () => {
  let bus = createBus<GameEvents>(), sounds: BattleSounds, base = 0;
  const said: string[] = [], shouted: string[] = [];
  const make = (collision: CollisionService | null = null): BattleSounds => new BattleSounds({ graph: new Graph(14), events: bus, voices: { say: (id) => { said.push(id); }, shout: (id) => { shouted.push(id); } }, collision, limit: 14, calm: () => false });
  const frame = (v: SimView | null = view()): void => sounds.update(0.016, v, 0, 1.6, 0, 0);
  beforeEach(() => {
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests'))); vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    FakeContext.now = 0; wired = new Set(); bus = createBus<GameEvents>(); said.length = 0; shouted.length = 0;
    sounds = make(); base = wired.size;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('is silent and deaf outside of a battle', () => {
    frame(view({ battle: false })); bus.emit('noise', noise());
    expect(sounds.active).toBe(false); expect(wired.size).toBe(base);
  });
  it('keeps to its voices in a burst of 200 shots and leaves nothing connected', () => {
    frame();
    for (let i = 0; i < 200; i++) { bus.emit('noise', noise({ x: (i % 40) - 20, z: 10 + i, by: 2 + (i % 39) })); if (i % 10 === 9) { pass(0.016); frame(); } expect(sounds.playing).toBeLessThanOrEqual(14); }
    expect(sounds.playing).toBe(14);
    pass(5); expect(sounds.bank.sources).toBe(0);
    bus.emit('noise', noise()); sounds.leave(); pass(1);
    expect(sounds.bank.sources).toBe(0); expect(wired.size).toBe(base);
    bus.emit('noise', noise()); expect(wired.size).toBe(base);
    frame(); expect(sounds.active).toBe(true);
  });
  it('starts at its own volume, not at that of the sound before', () => {
    frame(); bus.emit('noise', noise({ by: 1 }));
    const v = sounds.bank.voices.find((x) => x?.src)!;
    for (const p of [v.gain.gain, v.pan.pan, v.tone.frequency]) expect((p as unknown as FakeParam).glides).toBe(false);
    expect(v.gain.gain.value).toBeCloseTo(0.55); expect(v.pan.pan.value).toBe(0);
  });
  it('waits through a pause and leaves with the story', () => {
    frame(); frame(null); expect(sounds.active).toBe(true);
    for (let i = 0; i < 400; i++) frame(null);
    expect(sounds.active).toBe(false);
    frame(); frame(view({ battle: false })); expect(sounds.active).toBe(false);
  });
  it('lets a bullet whiz only when it passes close, and never the own one', () => {
    const shoot = (x: number, by: number): number => { const n = sounds.bank.sources; bus.emit('tracer', { by, gun: 'pistol', from: { x, y: 1.6, z: 60 }, to: { x, y: 1.6, z: -60 }, speed: 300, hit: 'none' }); return sounds.bank.sources - n; };
    frame();
    expect(shoot(3, 2)).toBe(1); pass(1); expect(shoot(5, 2)).toBe(0); expect(shoot(1, 1)).toBe(0);
  });
  it('muffles behind a house and pans to the side of the source', () => {
    const last = () => sounds.bank.voices.find((v) => v?.src)!;
    frame(); bus.emit('noise', noise({ x: -20 })); const open = last().gain.gain.value;
    expect(last().pan.pan.value).toBeGreaterThan(0.3);
    sounds.leave(); sounds = make(wall(8)); frame(); bus.emit('noise', noise({ x: -20 }));
    expect(last().gain.gain.value).toBeLessThan(open * 0.5);
  });
  it('speaks messages with the voice of the speaker', () => {
    frame();
    bus.emit('comms', { id: 'yes', by: 1, name: 'Me', text: { en: 'Yes' } }); bus.emit('comms', { id: 'yes', by: 2, name: 'Her', text: { en: 'Yes' } });
    expect(said[0]).toMatch(/^comms_man_/); expect(shouted[0]).toMatch(/^comms_woman_/);
  });
});

describe('cues for the eye', () => {
  it('shows direction, distance and fades within 1.5 s', () => {
    const c = createCues(), e = ear();
    c.update(0, e); c.hear(noise({ x: 30, z: 0 }), 1);
    const [first] = c.update(0.1, e);
    expect(first!.yaw).toBeCloseTo(Math.PI / 2); expect(first!.metres).toBeCloseTo(30, 1); expect(first!.kind).toBe('shot');
    const strong = first!.strength; expect(c.update(0.5, e)[0]!.strength).toBeLessThan(strong); expect(c.update(1, e)).toHaveLength(0);
  });
  it('leaves out own noises and those out of reach', () => {
    const c = createCues(); c.update(0, ear());
    c.hear(noise({ by: 1 }), 1); c.hear(noise({ z: 600 }), 1); c.hear(noise({ kind: 'pickup' }), 1);
    expect(c.update(0, ear())).toHaveLength(0);
  });
  it('joins one direction, holds at most six and gives back the same array', () => {
    const c = createCues(), out = c.update(0, ear());
    c.hear(noise({ x: 1 }), 1); c.hear(noise({ x: 2, z: 40 }), 1); expect(c.update(0, ear())).toHaveLength(1);
    for (let i = 0; i < 12; i++) c.hear(noise({ x: Math.sin(i * 0.52) * 30, z: Math.cos(i * 0.52) * 30 }), 1);
    expect(c.update(0, ear())).toBe(out); expect(out).toHaveLength(MOST_CUES);
  });
  it('is weaker behind a wall and tells above from below', () => {
    const open = createCues(), hidden = createCues({ collision: wall(8) });
    for (const c of [open, hidden]) { c.update(0.016, ear()); c.hear(noise({ y: 7 }), 1); }
    const a = open.update(0, ear())[0]!, b = hidden.update(0, ear())[0]!;
    expect(a.above).toBe(1); expect(b.strength).toBeLessThan(a.strength);
  });
  it('follows driven vehicles and forgets parked ones', () => {
    const c = createCues(), v = (id: number, driver: string | null): VehicleView => ({ id, driver, parked: driver === null, pose: makePose(20 * id, 0, 0) }) as unknown as VehicleView;
    const list = [v(1, 'man_a'), v(-1, null)];
    for (let i = 0; i < 100; i++) c.update(0.016, ear(), list);
    const out = c.update(0.016, ear(), list);
    expect(out).toHaveLength(1); expect(out[0]!.kind).toBe('vehicle'); expect(c.update(0.016, ear(), list, 1)[0]!.strength).toBeGreaterThan(0);
    c.clear(); expect(c.update(0, ear())).toHaveLength(0);
  });
});
