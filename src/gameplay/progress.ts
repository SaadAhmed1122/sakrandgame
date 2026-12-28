import type { Localized } from '../core/contracts';
import { ACHIEVEMENTS } from './content/achievements';
import { isRecord } from './guards';
import type { World } from './world';

export const STAT_KEYS = [
  'walked', 'driven', 'top_speed', 'missions', 'jobs', 'earned', 'spent', 'photos', 'crashes', 'time',
  'fares', 'courier', 'races_won', 'fish', 'best_fish', 'runs', 'fines_paid', 'bribes', 'busted', 'evaded',
  'ajraks', 'photo_spots', 'stunts', 'tea', 'knockdowns', 'clean_missions', 'hospital', 'food', 'properties', 'cane_loads',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** Statistics and achievements. */
export class Progress {
  readonly stats: Record<string, number> = {};
  private readonly unlocked = new Set<string>();

  constructor(private readonly w: World) { this.reset(); }

  reset(): void {
    for (const k of STAT_KEYS) this.stats[k] = 0;
    this.stats['food'] = 1;
    this.unlocked.clear();
  }

  get(key: StatKey): number { return this.stats[key] ?? 0; }
  set(key: StatKey, value: number): void { this.stats[key] = value; }
  max(key: StatKey, value: number): void { if (value > this.get(key)) this.stats[key] = value; }

  add(key: StatKey, amount = 1): void {
    this.stats[key] = this.get(key) + amount;
    for (const a of ACHIEVEMENTS) if (a.stat === key && this.get(key) >= (a.goal ?? 1)) this.unlock(a.id);
  }

  unlock(id: string): void {
    if (this.unlocked.has(id)) return;
    const a = ACHIEVEMENTS.find((it) => it.id === id);
    if (!a) throw new Error(`Unknown achievement "${id}"`);
    this.unlocked.add(id);
    this.w.events.emit('achievement', { id, title: a.title });
  }

  has(id: string): boolean { return this.unlocked.has(id); }
  /** For the statistics screen. Food is a percentage there. */
  snapshot(): Readonly<Record<string, number>> {
    return { ...this.stats, food: Math.round(this.get('food') * 100), achievements: this.unlocked.size };
  }

  save(): unknown { return { stats: { ...this.stats }, achievements: [...this.unlocked] }; }

  load(data: unknown): void {
    this.reset();
    if (!isRecord(data)) return;
    const stats = data['stats'];
    if (isRecord(stats)) for (const k of STAT_KEYS) { const v = stats[k]; if (typeof v === 'number' && Number.isFinite(v)) this.stats[k] = v; }
    const got = data['achievements'];
    if (Array.isArray(got)) for (const id of got) if (ACHIEVEMENTS.some((a) => a.id === id)) this.unlocked.add(String(id));
  }
}

export interface Achievement { id: string; title: Localized; stat?: StatKey; goal?: number }
