import { MAX_STEPS, TICK } from '../core/contracts';

export interface LoopOptions { step(): void; render(alpha: number, dt: number): void }
export interface Loop { start(): void; stop(): void; setSimulating(on: boolean): void }

/** Longest frame time passed to render, so effects do not jump after a stall. */
const MAX_FRAME = 0.1;
/** Absorbs timestamp rounding, so a 60 Hz display runs one step per frame. */
const EPSILON = 1e-4;

/** One requestAnimationFrame, fixed 60 Hz steps, at most MAX_STEPS a frame; time beyond that is dropped. */
export function createLoop(options: LoopOptions): Loop {
  const doc = typeof document === 'undefined' ? null : document;
  let running = false;
  let simulating = true;
  let handle: number | null = null;
  let last: number | null = null;
  let accumulator = 0;

  const schedule = (): void => {
    if (handle === null && running && !doc?.hidden) handle = requestAnimationFrame(frame);
  };
  const unschedule = (): void => {
    if (handle !== null) cancelAnimationFrame(handle);
    handle = null;
    last = null;
  };

  function simulate(elapsed: number): void {
    accumulator += elapsed;
    let steps = 0;
    // A step may pause or stop the loop, so check again each time.
    while (running && simulating && steps < MAX_STEPS && accumulator >= TICK - EPSILON) {
      accumulator = Math.max(0, accumulator - TICK);
      steps++;
      options.step();
    }
    if (accumulator >= TICK) accumulator %= TICK;
  }

  function frame(now: number): void {
    handle = null;
    // Schedule first: an exception is still reported, but does not freeze the game.
    schedule();
    const elapsed = last === null ? 0 : Math.max(0, (now - last) / 1000);
    last = now;
    if (simulating) simulate(elapsed);
    // While paused the accumulator, and with it alpha, stays put, so nothing twitches.
    if (running) options.render(Math.min(1, accumulator / TICK), Math.min(elapsed, MAX_FRAME));
  }

  const onVisibility = (): void => {
    if (doc?.hidden) unschedule();
    else schedule();
  };

  return {
    start() {
      if (running) return;
      running = true;
      accumulator = 0;
      doc?.addEventListener('visibilitychange', onVisibility);
      schedule();
    },
    stop() {
      if (!running) return;
      running = false;
      doc?.removeEventListener('visibilitychange', onVisibility);
      unschedule();
    },
    setSimulating(on) { simulating = on; },
  };
}
