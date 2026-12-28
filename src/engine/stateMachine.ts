import { TRANSITIONS, type Bus, type GameEvents, type GameStateId } from '../core/contracts';

export interface StateMachine { readonly state: GameStateId; go(to: GameStateId): boolean }

/**
 * Enforces TRANSITIONS. A refused transition returns false and changes nothing.
 * A listener may call go(); those events are queued so every listener sees changes in order.
 */
export function createStateMachine(events: Bus<GameEvents>): StateMachine {
  let state: GameStateId = 'BOOT';
  const queue: GameEvents['stateChanged'][] = [];
  let emitting = false;

  function flush(): void {
    if (emitting) return;
    emitting = true;
    try {
      for (let change = queue.shift(); change; change = queue.shift()) events.emit('stateChanged', change);
    } finally {
      emitting = false;
    }
  }

  return {
    get state() { return state; },
    go(to) {
      if (!TRANSITIONS[state].includes(to)) return false;
      const from = state;
      state = to;
      queue.push({ from, to });
      flush();
      return true;
    },
  };
}
