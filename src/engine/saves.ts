import type { SaveData, SaveMeta, SaveService } from '../core/contracts';

/** Slot 0 is the autosave. */
export const SAVE_SLOTS = 4;
const SAVE_VERSION = 1;
const slotKey = (slot: number): string => `sakrand.save.${slot}`;
const asideKey = (slot: number): string => `sakrand.save.${slot}.corrupt`;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isSlot = (slot: number): boolean => Number.isInteger(slot) && slot >= 0 && slot < SAVE_SLOTS;

export function isSaveData(v: unknown): v is SaveData {
  if (!isRecord(v) || v.version !== SAVE_VERSION || !isNumber(v.savedAt)) return false;
  if (v.difficulty !== 'easy' && v.difficulty !== 'normal' && v.difficulty !== 'hard') return false;
  const { clock, player, sections } = v;
  if (!isRecord(clock) || !isNumber(clock.day) || !isNumber(clock.minutes) || !['clear', 'haze', 'dust', 'rain'].includes(String(clock.weather))) return false;
  if (!isRecord(player) || !(['x', 'y', 'z', 'yaw', 'health'] as const).every((k) => isNumber(player[k]))) return false;
  return isRecord(sections);
}

/** First finite number stored under one of the names, at the top of `sections` or one level down. */
function findNumber(sections: Record<string, unknown>, names: readonly string[], fallback: number): number {
  const places = [sections, ...Object.values(sections).filter(isRecord)];
  for (const name of names) {
    for (const place of places) {
      const value = place[name];
      if (isNumber(value)) return value;
    }
  }
  return fallback;
}

/** Slots 0 to 3. Unreadable data is moved to a ".corrupt" key, so it is neither used nor lost. */
class SaveStore implements SaveService {
  constructor(private readonly storage: Storage | null) {}

  write(slot: number, data: SaveData): boolean {
    if (!this.storage || !isSlot(slot)) return false;
    if (!isSaveData(data)) {
      console.error('Save refused: the data is not valid.', data);
      return false;
    }
    try {
      this.storage.setItem(slotKey(slot), JSON.stringify(data));
      return true;
    } catch (err) {
      console.warn(`Slot ${slot} could not be written; the previous save is kept.`, err);
      return false;
    }
  }

  read(slot: number): SaveData | null {
    const raw = this.raw(slot);
    if (raw === null) return null;
    try {
      const data: unknown = JSON.parse(raw);
      if (isSaveData(data)) return data;
      console.warn(`Slot ${slot} does not hold a version ${SAVE_VERSION} save.`);
    } catch (err) {
      console.warn(`Slot ${slot} is damaged.`, err);
    }
    this.setAside(slot, raw);
    return null;
  }

  /** Chapter and money are looked up in `sections` by name, because gameplay owns that layout. */
  meta(slot: number): SaveMeta | null {
    const data = this.read(slot);
    if (!data) return null;
    return {
      slot, day: data.clock.day, savedAt: data.savedAt,
      chapter: findNumber(data.sections, ['chapter'], 1),
      money: findNumber(data.sections, ['money', 'balance', 'cash'], 0),
    };
  }

  remove(slot: number): void {
    if (!isSlot(slot)) return;
    try {
      this.storage?.removeItem(slotKey(slot));
    } catch (err) {
      console.warn(`Slot ${slot} could not be removed.`, err);
    }
  }

  private raw(slot: number): string | null {
    if (!this.storage || !isSlot(slot)) return null;
    try {
      return this.storage.getItem(slotKey(slot));
    } catch (err) {
      console.warn(`Slot ${slot} could not be read.`, err);
      return null;
    }
  }

  private setAside(slot: number, raw: string): void {
    try {
      this.storage?.setItem(asideKey(slot), raw);
      this.storage?.removeItem(slotKey(slot));
    } catch (err) {
      // No room for the copy: leave the original where it is.
      console.warn(`Damaged slot ${slot} could not be set aside.`, err);
    }
  }
}

export const createSaves = (storage: Storage | null): SaveService => new SaveStore(storage);
