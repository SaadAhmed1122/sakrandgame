import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/core/bus';
import type { GameEvents, SaveData } from '../../src/core/contracts';
import { createSaves } from '../../src/engine/saves';
import { createSettings, detectLanguage } from '../../src/engine/settings';
import { MemoryStorage } from './helpers';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(console, 'error').mockImplementation(() => undefined); });
afterEach(() => vi.restoreAllMocks());

const save = (over: Partial<SaveData> = {}): SaveData => ({
  version: 1, savedAt: 1234, difficulty: 'hard', clock: { day: 3, minutes: 600, weather: 'haze' },
  player: { x: 1, y: 0, z: -2, yaw: 0.5, health: 1 }, sections: { wallet: { money: 750 }, missions: { chapter: 2 } }, ...over,
});

describe('settings', () => {
  it('stores changes, announces them once and reads them back', () => {
    const storage = new MemoryStorage(), events = createBus<GameEvents>(), seen = vi.fn();
    events.on('settingsChanged', seen);
    const settings = createSettings(storage, events);
    settings.set('language', 'sd');
    settings.set('language', 'sd');
    settings.set('master', 0.25);
    expect(seen.mock.calls).toEqual([[{ key: 'language' }], [{ key: 'voiceLang' }], [{ key: 'master' }]]);
    expect(createSettings(storage, events).value).toMatchObject({ language: 'sd', voiceLang: 'sd', master: 0.25 });
  });

  it('lets the voice follow the language, unless voices are off', () => {
    const settings = createSettings(new MemoryStorage(), createBus<GameEvents>());
    settings.set('language', 'sd'); settings.set('voiceLang', 'ur');
    expect(settings.value).toMatchObject({ language: 'sd', voiceLang: 'ur' });
    settings.set('voiceLang', 'off'); settings.set('language', 'en');
    expect(settings.value.voiceLang).toBe('off');
  });

  it('gives Sindhi voices once to players who chose Sindhi before they existed', () => {
    const storage = new MemoryStorage(), open = () => createSettings(storage, createBus<GameEvents>());
    storage.setItem('sakrand.settings', JSON.stringify({ language: 'sd', voiceLang: 'ur' }));
    expect(open().value.voiceLang).toBe('sd');
    open().set('voiceLang', 'ur');
    expect(open().value.voiceLang).toBe('ur');
  });

  it('keeps good stored values and replaces bad ones', () => {
    const storage = new MemoryStorage();
    storage.setItem('sakrand.settings', JSON.stringify({ language: 'fr', master: 9, fov: 'wide', invertY: 1, units: 'mph', extra: true }));
    const { value } = createSettings(storage, createBus<GameEvents>());
    expect(value).toMatchObject({ language: 'en', master: 1, fov: 65, invertY: false, units: 'mph' });
    expect(value).not.toHaveProperty('extra');
  });

  it.each(['{broken', '[]', 'null', '7'])('falls back to defaults for %s', (raw) => {
    const storage = new MemoryStorage();
    storage.setItem('sakrand.settings', raw);
    expect(createSettings(storage, createBus<GameEvents>()).value.quality).toBe('auto');
  });

  it('works without storage and with full storage', () => {
    const full = new MemoryStorage();
    full.full = true;
    for (const storage of [null, full]) {
      const settings = createSettings(storage, createBus<GameEvents>());
      settings.set('fov', 80);
      expect(settings.value.fov).toBe(80);
      settings.set('fov', Number.NaN);
      expect(settings.value.fov).toBe(80);
      settings.reset();
      expect(settings.value.fov).toBe(65);
    }
  });

  it('detects Urdu and Sindhi, and otherwise uses English', () => {
    expect(detectLanguage(['ur-PK', 'en'])).toBe('ur');
    expect(detectLanguage(['de', 'sd'])).toBe('sd');
    expect(detectLanguage(['fr-FR'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });
});

describe('saves', () => {
  it('round trips every slot and removes them separately', () => {
    const saves = createSaves(new MemoryStorage());
    for (let slot = 0; slot < 4; slot++) expect(saves.write(slot, save({ savedAt: slot + 1 }))).toBe(true);
    expect(saves.read(2)).toEqual(save({ savedAt: 3 }));
    expect(saves.meta(1)).toEqual({ slot: 1, day: 3, chapter: 2, money: 750, savedAt: 2 });
    saves.remove(2);
    expect(saves.read(2)).toBeNull();
    expect(saves.read(3)).not.toBeNull();
  });

  it.each([-1, 4, 1.5, Number.NaN])('refuses slot %d', (slot) => {
    const saves = createSaves(new MemoryStorage());
    expect(saves.write(slot, save())).toBe(false);
    expect(saves.read(slot)).toBeNull();
  });

  it.each([['broken JSON', '{"version":1'], ['another version', JSON.stringify({ ...save(), version: 2 })], ['a missing player', JSON.stringify({ ...save(), player: null })]])('sets %s aside', (_name, raw) => {
    const storage = new MemoryStorage(), saves = createSaves(storage);
    storage.setItem('sakrand.save.1', raw);
    expect(saves.read(1)).toBeNull();
    expect(saves.meta(1)).toBeNull();
    expect(storage.getItem('sakrand.save.1.corrupt')).toBe(raw);
    expect(saves.write(1, save())).toBe(true);
    expect(saves.read(1)).toEqual(save());
  });

  it('returns false when storage is full or missing, and keeps the old save', () => {
    const storage = new MemoryStorage(), saves = createSaves(storage);
    saves.write(0, save());
    storage.full = true;
    expect(saves.write(0, save({ savedAt: 99 }))).toBe(false);
    expect(saves.read(0)?.savedAt).toBe(1234);
    expect(createSaves(null).write(0, save())).toBe(false);
  });

  it('refuses data that would not load again', () => {
    const saves = createSaves(new MemoryStorage());
    expect(saves.write(0, save({ player: { x: Number.NaN, y: 0, z: 0, yaw: 0, health: 1 } }))).toBe(false);
  });
});
