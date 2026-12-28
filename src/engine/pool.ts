export interface Pool<T> {
  acquire(): T;
  release(item: T): void;
  /** Objects waiting for reuse. */
  readonly free: number;
  /** Objects handed out and not yet returned. */
  readonly used: number;
}

/** Object pool. Releasing something that is not checked out throws, because it always hides a bug. */
export function createPool<T extends object>(create: () => T, reset: (item: T) => void, prewarm = 0): Pool<T> {
  const idle: T[] = [];
  const active = new Set<T>();
  for (let i = 0; i < prewarm; i++) idle.push(create());
  return {
    acquire() {
      const item = idle.pop() ?? create();
      active.add(item);
      return item;
    },
    release(item) {
      if (!active.delete(item)) throw new Error('Pool: released an item that is not in use');
      reset(item);
      idle.push(item);
    },
    get free() { return idle.length; },
    get used() { return active.size; },
  };
}
