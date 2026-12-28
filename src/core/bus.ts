import type { Bus, GameEvents, Intents } from './contracts';

export function createBus<M>(): Bus<M> {
  const map = new Map<keyof M, Set<(p: never) => void>>();
  return {
    on(type, fn) {
      let set = map.get(type);
      if (!set) map.set(type, (set = new Set()));
      set.add(fn as (p: never) => void);
      return () => void set.delete(fn as (p: never) => void);
    },
    emit(type, payload) {
      const set = map.get(type);
      if (!set) return;
      for (const fn of [...set]) {
        try {
          (fn as (p: unknown) => void)(payload);
        } catch (err) {
          console.error(`Listener for "${String(type)}" failed`, err);
        }
      }
    },
    clear: () => map.clear(),
  };
}

/** Presentation events live for the whole page; screens unsubscribe themselves. */
export const events: Bus<GameEvents> = createBus<GameEvents>();
export const intents: Bus<Intents> = createBus<Intents>();
