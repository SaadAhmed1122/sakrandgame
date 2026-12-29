import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VEHICLE_IDS } from '../../src/core/contracts';
import { HELD_HORN } from '../../src/audio/oneshots';
import table from '../../src/data/sfx.json';
import { pauseAfter } from '../../src/data/voices';

const DIR = 'public/assets/sfx', entries = Object.entries(table as Record<string, { from: number; loop?: number; slots?: number }>);

describe('recorded sounds', () => {
  it('has a file and a credit for every sound, and no file without a use', () => {
    const credits = readFileSync('CREDITS.md', 'utf8');
    for (const [name, e] of entries) {
      expect(existsSync(`${DIR}/${name}.mp3`), name).toBe(true);
      expect(credits, name).toContain(`https://freesound.org/s/${e.from}/`);
      if (e.loop !== undefined) expect(e.loop, name).toBeGreaterThan(1);
    }
    expect(readdirSync(DIR).sort()).toEqual(entries.map(([n]) => `${n}.mp3`).sort());
  });

  it('stays a small download', () => {
    expect(entries.reduce((sum, [n]) => sum + statSync(`${DIR}/${n}.mp3`).size, 0)).toBeLessThan(1.6e6);
  });

  it('gives every vehicle a horn', () => {
    const own = ['truck', 'bus', 'donkey_cart'];
    for (const id of VEHICLE_IDS) expect(HELD_HORN[id] !== undefined || own.includes(id), id).toBe(true);
  });
});

it('leaves natural pauses: short after a question, never equal, never long', () => {
  const lines = ['How are you?', 'I am well, thank God.', 'The electricity comes, the electricity goes. We stay.', 'Come!', 'Then it is a quiet day.'], gaps = lines.map(pauseAfter);
  expect(new Set(gaps).size).toBeGreaterThan(3);
  for (const g of gaps) { expect(g).toBeGreaterThan(0.1); expect(g).toBeLessThan(0.9); }
  expect(gaps[0]).toBeLessThan(gaps[2]!);
});
