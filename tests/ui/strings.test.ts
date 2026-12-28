import { describe, expect, it } from 'vitest';
import strings from '../../src/data/ui_strings.json';
import { STAT_KEYS } from '../../src/gameplay/progress';

const LANGS = ['en', 'ur', 'sd'] as const;
const table = strings as Readonly<Record<(typeof LANGS)[number], Readonly<Record<string, string>>>>;
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('interface text', () => {
  it('has the same keys in every language, none empty', () => {
    const keys = Object.keys(table.en).sort();
    for (const l of LANGS) { expect(Object.keys(table[l]).sort()).toEqual(keys); expect(keys.filter((k) => !table[l][k]?.trim())).toEqual([]); }
  });
  it('keeps the same placeholders in every translation', () => {
    for (const l of LANGS) expect(Object.keys(table.en).filter((k) => holes(table[l][k]!).join() !== holes(table.en[k]!).join())).toEqual([]);
  });
  it('names every statistic the simulation reports', () => {
    expect([...STAT_KEYS, 'achievements'].filter((k) => !table.en[`stat.${k}`])).toEqual([]);
  });
});
