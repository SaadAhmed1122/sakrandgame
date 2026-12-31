import { readFileSync } from 'node:fs';
import type { CityJson, CityService, PlaceData } from '../../src/core/contracts';

export const loadCity = (): CityJson => JSON.parse(readFileSync(new URL('../../game/data/city.json', import.meta.url), 'utf8')) as CityJson;

/** Only what the engine uses: ground height. Everything else throws, so hidden use would show up. */
export function fakeCity(height: (x: number, z: number, yHint?: number) => number = () => 0): CityService {
  const unused = (): never => { throw new Error('not part of the engine tests'); };
  return {
    get json(): CityJson { return unused(); },
    place: (): PlaceData => unused(), placePosition: unused, placeYaw: unused, placeRoadside: unused, placeName: unused,
    districtAt: unused, roadEdge: () => Infinity, isWater: unused, surfaceAt: unused, groundHeight: height,
  };
}

export class MemoryStorage implements Storage {
  readonly map = new Map<string, string>();
  full = false;
  get length(): number { return this.map.size; }
  clear(): void { this.map.clear(); }
  getItem(key: string): string | null { return this.map.get(key) ?? null; }
  key(index: number): string | null { return [...this.map.keys()][index] ?? null; }
  removeItem(key: string): void { this.map.delete(key); }
  setItem(key: string, value: string): void {
    if (this.full) throw new DOMException('no room', 'QuotaExceededError');
    this.map.set(key, value);
  }
}
