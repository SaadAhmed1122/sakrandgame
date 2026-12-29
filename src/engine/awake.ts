import type { Bus, GameEvents } from '../core/contracts';

/** Keeps the screen of a phone on while someone plays: steering by touch alone does not always count as use. The browser lets go by itself when the tab is hidden. */
export function keepAwake(events: Bus<GameEvents>, nav: Pick<Navigator, 'wakeLock'> | undefined = globalThis.navigator): void {
  if (!nav?.wakeLock) return;
  let lock: WakeLockSentinel | null = null, wanted = false;
  events.on('stateChanged', ({ to }) => {
    wanted = to === 'PLAYING';
    if (!wanted) { void lock?.release(); lock = null; return; }
    if (lock && !lock.released) return;
    nav.wakeLock.request('screen').then((l) => { if (wanted) lock = l; else void l.release(); }, (err: unknown) => { console.info('The screen may switch off while playing', err); });
  });
}
