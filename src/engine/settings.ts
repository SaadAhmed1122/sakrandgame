import { clamp, type Bus, type GameEvents, type Language, type Settings, type SettingsService } from '../core/contracts';

const SETTINGS_KEY = 'sakrand.settings';
/** Since version 2 the characters can speak Sindhi. */
const VERSION = 2;
const BINDINGS_KEY = 'sakrand.bindings';

/** Storage for rebound keys. InputManager finds it on the settings service. */
export interface BindingStore {
  loadBindings(): Record<string, string>;
  saveBindings(bindings: Readonly<Record<string, string>>): void;
  /** Called after reset() has cleared the stored bindings. */
  onBindingsReset(fn: () => void): () => void;
}
export type EngineSettings = SettingsService & BindingStore;

export const hasBindingStore = (s: SettingsService): s is EngineSettings => 'loadBindings' in s && 'saveBindings' in s && 'onBindingsReset' in s;

const CHOICES: { readonly [K in 'language' | 'quality' | 'difficulty' | 'steerMode' | 'units' | 'voiceLang']: readonly Settings[K][] } = {
  language: ['en', 'ur', 'sd'],
  quality: ['auto', 'low', 'medium', 'high'],
  difficulty: ['easy', 'normal', 'hard'],
  steerMode: ['buttons', 'wheel', 'tilt'],
  units: ['kmh', 'mph'],
  voiceLang: ['ur', 'sd', 'en', 'off'],
};
const RANGES: { readonly [key: string]: readonly [number, number] | undefined } = {
  master: [0, 1], music: [0, 1], sfx: [0, 1], ambient: [0, 1], radio: [0, 1], voice: [0, 1], shake: [0, 1],
  sensitivity: [0.1, 5], fov: [50, 100], textScale: [0.75, 1.75],
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Urdu or Sindhi only when the browser asks for it, otherwise English. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'ur' || base === 'sd' || base === 'en') return base;
  }
  return 'en';
}

export function defaultSettings(): Settings {
  const languages = typeof navigator === 'undefined' ? [] : (navigator.languages ?? []);
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const language = detectLanguage(languages);
  return {
    language, quality: 'auto', difficulty: 'normal',
    master: 0.8, music: 0.6, sfx: 0.9, ambient: 0.7, radio: 0.7, voice: 0.9, voiceLang: language === 'sd' ? 'sd' : 'ur', guide: true,
    sensitivity: 1, invertY: false, shake: reducedMotion ? 0 : 0.7, fov: 65, textScale: 1,
    subtitles: true, reducedMotion, leftHanded: false, steerMode: 'buttons', units: 'kmh',
  };
}

/** A usable value for the key, or null when the input makes no sense. Numbers are clamped into range. */
function cleanValue<K extends keyof Settings>(key: K, value: unknown, sample: Settings[K]): Settings[K] | null {
  if (typeof value !== typeof sample) return null;
  if (key in CHOICES) {
    const allowed: readonly unknown[] = CHOICES[key as keyof typeof CHOICES];
    return allowed.includes(value) ? (value as Settings[K]) : null;
  }
  const range = RANGES[key];
  if (range === undefined) return value as Settings[K];
  return Number.isFinite(value) ? (clamp(value as number, range[0], range[1]) as Settings[K]) : null;
}

function readJson(storage: Storage | null, key: string): Record<string, unknown> {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed)) return parsed;
    console.warn(`Stored "${key}" is not an object; defaults are used.`);
  } catch (err) {
    console.warn(`Stored "${key}" could not be read; defaults are used.`, err);
  }
  return {};
}

function writeJson(storage: Storage | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Private browsing or full storage: the setting still applies for this visit.
    console.warn(`"${key}" could not be stored.`, err);
  }
}

class SettingsStore implements SettingsService, BindingStore {
  private current: Settings;
  private readonly resetListeners = new Set<() => void>();

  constructor(private readonly storage: Storage | null, private readonly events: Bus<GameEvents>) {
    const stored = readJson(storage, SETTINGS_KEY);
    const merged = defaultSettings();
    const apply = <K extends keyof Settings>(key: K): void => {
      const value = cleanValue(key, stored[key], merged[key]);
      if (value !== null) merged[key] = value;
    };
    for (const key of Object.keys(merged) as (keyof Settings)[]) apply(key);
    // Before version 2 a Sindhi player had no way to choose Sindhi voices.
    if (stored['version'] !== VERSION && merged.language === 'sd' && merged.voiceLang === 'ur') merged.voiceLang = 'sd';
    this.current = merged;
  }

  get value(): Readonly<Settings> { return this.current; }

  set<K extends keyof Settings>(key: K, v: Settings[K]): void {
    const value = cleanValue(key, v, this.current[key]);
    if (value === null) {
      console.warn(`Setting "${key}" cannot be ${String(v)}; it was left unchanged.`);
      return;
    }
    if (value === this.current[key]) return;
    this.current = { ...this.current, [key]: value };
    this.store();
    this.events.emit('settingsChanged', { key });
    // Whoever chooses a language wants to hear it too. The voice can still be chosen separately afterwards.
    if (key === 'language' && this.current.voiceLang !== 'off') this.set('voiceLang', this.current.language);
  }

  private store(): void { writeJson(this.storage, SETTINGS_KEY, { ...this.current, version: VERSION }); }

  reset(): void {
    const before = this.current;
    this.current = defaultSettings();
    this.store();
    writeJson(this.storage, BINDINGS_KEY, {});
    for (const fn of this.resetListeners) fn();
    for (const key of Object.keys(before) as (keyof Settings)[]) {
      if (before[key] !== this.current[key]) this.events.emit('settingsChanged', { key });
    }
  }

  loadBindings(): Record<string, string> {
    const entries = Object.entries(readJson(this.storage, BINDINGS_KEY));
    return Object.fromEntries(entries.filter((e): e is [string, string] => typeof e[1] === 'string'));
  }

  saveBindings(bindings: Readonly<Record<string, string>>): void { writeJson(this.storage, BINDINGS_KEY, bindings); }

  onBindingsReset(fn: () => void): () => void {
    this.resetListeners.add(fn);
    return () => void this.resetListeners.delete(fn);
  }
}

export const createSettings = (storage: Storage | null, events: Bus<GameEvents>): EngineSettings => new SettingsStore(storage, events);
