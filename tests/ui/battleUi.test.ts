import { describe, expect, it } from 'vitest';
import { AMMO_IDS, ATTACH_IDS, COMMS_IDS, GEAR_IDS, GUN_IDS, HEAL_IDS, THROW_IDS, type ItemId } from '../../src/core/battle';
import strings from '../../src/data/ui_strings.json';
import { BATTLE_ITEMS } from '../../src/data/battleItems';
import { COMMS } from '../../src/gameplay/content/battle';
import { handful } from '../../src/ui/battle/items';
import { bearing, metresOutside, onScreen, spreadPixels } from '../../src/ui/battle/math';

const ITEMS: readonly ItemId[] = [...GUN_IDS, ...THROW_IDS, ...HEAL_IDS, ...AMMO_IDS, ...ATTACH_IDS, ...GEAR_IDS];

describe('directions', () => {
  it('reads north, east, south and west like a compass', () => {
    // Yaw 0 looks along +z, which is south.
    expect(Math.round(bearing(Math.PI))).toBe(0);
    expect(Math.round(bearing(Math.PI / 2))).toBe(90);
    expect(Math.round(bearing(0))).toBe(180);
    expect(Math.round(bearing(-Math.PI / 2))).toBe(270);
  });
  it('puts a noise from the right on the right', () => {
    const cam = 0.7, right = Math.atan2(-Math.cos(cam), Math.sin(cam));
    expect(onScreen(right, cam)).toBeCloseTo(Math.PI / 2);
    expect(onScreen(cam, cam)).toBeCloseTo(0);
  });
});

describe('sizes', () => {
  it('counts metres to the circle only from outside', () => {
    expect(metresOutside({ x: 0, z: 0, r: 100 }, 30, 0)).toBeLessThanOrEqual(0);
    expect(metresOutside({ x: 0, z: 0, r: 100 }, 130, 0)).toBeCloseTo(30);
  });
  it('opens the crosshair with the spread and with the zoom', () => {
    expect(spreadPixels(0.04, 900, 60, 1)).toBeGreaterThan(spreadPixels(0.02, 900, 60, 1));
    expect(spreadPixels(0.02, 900, 60, 2)).toBeGreaterThan(spreadPixels(0.02, 900, 60, 1));
  });
  it('drops a handful, and never more than there is', () => {
    expect(handful('ammo_heavy', 120)).toBe(30);
    expect(handful('ammo_heavy', 12)).toBe(12);
    expect(handful('bandage', 5)).toBe(1);
    expect(handful('bandage', 0)).toBe(0);
  });
});

describe('words', () => {
  it('has every key of the battle in all three languages', () => {
    const keys = (l: 'en' | 'ur' | 'sd'): string[] => Object.keys(strings[l]).filter((k) => /^(battle|act)\./.test(k)).sort();
    expect(keys('ur')).toEqual(keys('en')); expect(keys('sd')).toEqual(keys('en'));
  });
  it('names every thing and every message in all three languages', () => {
    for (const id of ITEMS) for (const l of ['en', 'ur', 'sd'] as const) expect(BATTLE_ITEMS[id].name[l], `${id} ${l}`).toBeTruthy();
    for (const id of COMMS_IDS) for (const l of ['en', 'ur', 'sd'] as const) expect(COMMS[id].man.text[l], `${id} ${l}`).toBeTruthy();
  });
});
