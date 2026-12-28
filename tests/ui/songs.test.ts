import { describe, expect, it } from 'vitest';
import { FORM, ornament, parsePhrase, pitch, STATIONS } from '../../src/audio/songs';

const songs = STATIONS.flat();
const length = (s: string): number => s.trim().split(/\s+/).length;

describe('radio songs', () => {
  it('has three stations with at least two songs each', () => {
    expect(STATIONS).toHaveLength(3);
    for (const s of STATIONS) expect(s.length).toBeGreaterThanOrEqual(2);
  });
  it.each(songs.map((s) => [s.name, s] as const))('%s: every line fills exactly one rhythm cycle and parses', (_, s) => {
    for (const p of [...s.sthayi, ...s.antara, ...s.solo, s.bass]) { expect(length(p), p).toBe(s.steps); expect(parsePhrase(p).length).toBeGreaterThan(0); }
    for (const g of [...s.groove, s.fill, ...(s.clap ? [s.clap] : [])]) expect(length(g), g).toBe(s.steps);
    expect(s.scale).toHaveLength(7);
  });
  it('ends the refrain on the root', () => {
    for (const s of songs) expect(parsePhrase(s.sthayi[s.sthayi.length - 1]!).at(-1)!.degree).toBe(1);
  });
  it('keeps the total length when it decorates a phrase', () => {
    for (const s of songs) for (const p of s.sthayi) {
      const sum = (n: { length: number }[]): number => n.reduce((a, b) => a + b.length, 0), plain = parsePhrase(p);
      expect(sum(ornament(plain, 1, () => 0))).toBe(sum(plain));
    }
  });
  it('tunes octaves and comes back to the refrain', () => {
    const s = songs[0]!;
    expect(pitch(s, 1, 1)).toBeCloseTo(s.root * 2);
    expect(FORM.filter((f) => f.section === 'sthayi').length).toBeGreaterThan(2);
  });
});
