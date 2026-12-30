import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loudness, Mouth, STEPS } from '../../src/audio/loudness';
import type { Bus, GameEvents } from '../../src/core/contracts';
import { blink, Faces } from '../../src/render/faces';

type Handler = (e: unknown) => void;
const QUIET = { line: null, street: null };

function faces(): { faces: Faces; emit: (name: keyof GameEvents, e?: unknown) => void } {
  const on = new Map<string, Handler>();
  const bus = { on: (name: string, f: Handler) => { on.set(name, f); return () => { on.delete(name); }; } } as unknown as Pick<Bus<GameEvents>, 'on'>;
  return { faces: new Faces(bus, 0), emit: (name, e) => on.get(name)?.(e) };
}

const mouth = (f: Faces, id: number): number => f.code(id, 3) % 1;

/** The widest a mouth opens within a second. */
function widest(f: Faces, id: number, levels: { line: number | null; street: number | null }): number {
  let most = 0;
  for (let i = 0; i < 60; i++) { f.update(1 / 60, levels); most = Math.max(most, mouth(f, id)); }
  return most;
}

describe('loudness of a voice', () => {
  const rate = 8000, tone = (s: number, volume: number): number[] => Array.from({ length: s * rate }, (_, i) => Math.sin(i * 0.3) * volume);

  it('is high in speech, zero in silence, and does not depend on the volume of the recording', () => {
    for (const volume of [0.05, 0.8]) {
      const c = loudness(Float32Array.from([...tone(1, volume), ...tone(1, 0)]), rate);
      expect(c.length).toBe(2 * STEPS);
      expect(c[10]).toBeGreaterThan(0.8);
      expect(c[STEPS + 10]).toBe(0);
    }
  });

  it('stays zero for an empty recording', () => { expect(Math.max(...loudness(new Float32Array(rate), rate))).toBe(0); });

  it('moves a mouth only while time runs, and closes it at the end', () => {
    const m = new Mouth(); expect(m.open).toBeNull();
    m.start(Float32Array.from([0, 1, 1, 0]));
    expect(m.open).toBe(0);
    m.advance(1 / STEPS); expect(m.open).toBeCloseTo(1);
    m.advance(0); expect(m.open).toBeCloseTo(1);
    m.advance(1); expect(m.open).toBe(0);
    m.stop(); expect(m.open).toBeNull();
  });
});

describe('faces', () => {
  it('never go below zero without a recording, which would show as a wide open mouth', () => {
    const { faces: f, emit } = faces();
    emit('dialogue', { actor: 7, seconds: 60 });
    for (let i = 0; i < 3000; i++) {
      f.update(1 / 60, QUIET);
      const lids = Math.round(blink((i + 1) / 60, 7) * 15), code = f.code(7, 3);
      expect(code).toBeGreaterThanOrEqual(0); expect(Math.abs(Math.floor(code) - lids)).toBeLessThanOrEqual(1);
    }
  });

  it('blink about 10 to 30 times a minute, briefly, and not all together', () => {
    let together = 0;
    for (let id = 0; id < 40; id++) {
      let times = 0, shut = 0, was = 0;
      for (let t = 0; t < 60; t += 1 / 60) {
        const b = blink(t, id);
        expect(b).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(1);
        if (b > 0 && was === 0) times++;
        if (b > 0.5) shut++;
        was = b;
      }
      expect(times).toBeGreaterThanOrEqual(10); expect(times).toBeLessThanOrEqual(30);
      expect(shut / 3600).toBeLessThan(0.06);
      if (blink(12.3, id) > 0) together++;
    }
    expect(together).toBeLessThan(12);
  });

  it('only the speaker opens the mouth, along with the recording', () => {
    const { faces: f, emit } = faces();
    emit('dialogue', { actor: 7, seconds: 3 });
    expect(widest(f, 7, { line: 1, street: null })).toBeGreaterThan(0.9);
    expect(mouth(f, 8)).toBe(0); expect(mouth(f, 0)).toBe(0);
    emit('dialogue', null);
    widest(f, 7, QUIET); expect(mouth(f, 7)).toBe(0);
  });

  it('the player speaks their own lines, and nobody nearby speaks for a telephone', () => {
    const { faces: f, emit } = faces();
    emit('dialogue', { you: true, actor: 7, seconds: 3 });
    expect(widest(f, 0, { line: 0.8, street: null })).toBeGreaterThan(0.5); expect(mouth(f, 7)).toBe(0);
    emit('dialogue', { phone: true, actor: 7, seconds: 3 });
    widest(f, 7, { line: 0.8, street: null }); expect(mouth(f, 7)).toBe(0);
  });

  it('without sound the mouth moves for as long as the line lasts', () => {
    const { faces: f, emit } = faces();
    emit('overheard', { actor: 5, seconds: 2 });
    expect(widest(f, 5, QUIET)).toBeGreaterThan(0.3);
    for (let i = 0; i < 180; i++) f.update(1 / 60, QUIET);
    expect(mouth(f, 5)).toBeLessThan(0.01);
  });

  it('far away nothing moves', () => {
    const { faces: f, emit } = faces();
    emit('dialogue', { actor: 7, seconds: 3 });
    widest(f, 7, { line: 1, street: null });
    expect(f.code(7, 40)).toBe(0);
  });
});

describe('recorded movement', () => {
  interface Clip { seconds: number; loop: boolean }
  const text = readFileSync('public/assets/manifest.json', 'utf8');
  const find = (v: unknown): Record<string, Clip> | null => {
    if (!v || typeof v !== 'object') return null;
    const o = v as Record<string, unknown>;
    if (o.clips) return o.clips as Record<string, Clip>;
    for (const k of Object.values(o)) { const c = find(k); if (c) return c; }
    return null;
  };

  it('is packed: own walk and stance for women, folded arms, all as loops', () => {
    const clips = find(JSON.parse(text))!;
    for (const c of ['walk', 'walk_w', 'run', 'sprint', 'idle', 'idle_w', 'idle_folded', 'talk', 'explain']) expect(clips[c]?.loop, c).toBe(true);
    expect(clips.idle!.seconds).toBeGreaterThan(5);
  });
});
