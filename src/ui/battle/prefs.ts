/**
 * The ring of sounds on or off. SettingsStore keeps only the keys of `Settings`, which belongs to src/core, so this one choice has its own entry.
 * Never chosen: on for touch screens, which are often muted, off elsewhere.
 */
const KEY = 'sakrand.battle.ring';
let chosen: boolean | null | undefined;

function load(): boolean | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === '1' ? true : raw === '0' ? false : null;
  } catch (err) {
    console.warn('The sound ring setting could not be read; the default is used.', err);
    return null;
  }
}

export function soundRing(touch: boolean): boolean {
  if (chosen === undefined) chosen = load();
  return chosen ?? touch;
}

/** Null goes back to the default. */
export function setSoundRing(on: boolean | null): void {
  chosen = on;
  try {
    if (on === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, on ? '1' : '0');
  } catch (err) {
    console.warn('The sound ring setting applies to this visit only.', err);
  }
}
