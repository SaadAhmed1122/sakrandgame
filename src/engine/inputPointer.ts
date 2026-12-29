/** Mouse look with pointer lock, or by dragging where the lock is refused. Reports pixels. */
export interface PointerCallbacks {
  look(dx: number, dy: number): void;
  zoom(steps: number): void;
  used(kind: 'mouse' | 'touch'): void;
  /** The browser ended the lock (Esc, or the window lost focus). */
  lockLost(): void;
  /** Left and right mouse button while the pointer is locked in a battle. */
  button(which: 'fire' | 'ads', down: boolean): void;
}

/** Some browsers report rare huge jumps while locked. */
const MAX_JUMP = 250;
/** Pixels of wheel travel in one notch. */
const WHEEL_NOTCH = 100;
const PIXELS_PER_LINE = 33;

export class PointerLook {
  private enabled = true;
  private dragId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private releasing = false;
  /** The click that catches the pointer is not a shot. */
  private catching = false;
  /** Mouse buttons are weapons, and the right one opens no menu. */
  battle = false;
  private readonly abort = new AbortController();

  constructor(private readonly target: HTMLElement, private readonly callbacks: PointerCallbacks) {
    const doc = target.ownerDocument;
    const { signal } = this.abort;
    target.addEventListener('pointerdown', this.onDown, { signal });
    doc.addEventListener('pointermove', this.onMove, { signal });
    doc.addEventListener('pointerup', this.onUp, { signal });
    doc.addEventListener('pointercancel', this.onUp, { signal });
    doc.addEventListener('pointerlockchange', this.onLockChange, { signal });
    // Pointer events report only the first of several buttons, so aiming while firing needs mouse events.
    target.addEventListener('mousedown', this.onButton, { signal });
    doc.addEventListener('mouseup', this.onButton, { signal });
    target.addEventListener('contextmenu', (e) => { if (this.battle && this.enabled) e.preventDefault(); }, { signal });
    target.addEventListener('wheel', this.onWheel, { signal, passive: false });
  }

  get locked(): boolean { return this.target.ownerDocument.pointerLockElement === this.target; }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.release();
  }

  release(): void {
    this.dragId = null;
    if (!this.locked) return;
    this.releasing = true;
    this.target.ownerDocument.exitPointerLock();
  }

  dispose(): void {
    this.release();
    this.abort.abort();
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.callbacks.used(e.pointerType === 'mouse' ? 'mouse' : 'touch');
    // Fingers are handled by the touch interface.
    if (!this.enabled || e.pointerType !== 'mouse' || this.locked) return;
    this.dragId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.requestLock();
  };

  private requestLock(): void {
    if (typeof this.target.requestPointerLock !== 'function') return;
    this.catching = true;
    // Older browsers return undefined instead of a promise. A refusal is normal: dragging still works.
    const request: Promise<void> | undefined = this.target.requestPointerLock();
    request?.catch((err: unknown) => console.info('Pointer lock is not available; drag to look.', err));
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (this.locked) {
      if (Math.abs(e.movementX) < MAX_JUMP && Math.abs(e.movementY) < MAX_JUMP) this.callbacks.look(e.movementX, e.movementY);
    } else if (e.pointerId === this.dragId) {
      this.callbacks.look(e.clientX - this.lastX, e.clientY - this.lastY);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private readonly onButton = (e: MouseEvent): void => {
    const which = e.button === 0 ? 'fire' : e.button === 2 ? 'ads' : null, down = e.type === 'mousedown';
    if (this.battle && this.enabled && which && !(down && (this.catching || !this.locked))) this.callbacks.button(which, down);
    if (!down) this.catching = false;
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragId) this.dragId = null;
  };

  private readonly onLockChange = (): void => {
    if (this.locked) {
      this.dragId = null;
      // The game may have been paused while the request was pending.
      if (!this.enabled) this.release();
      return;
    }
    const wanted = this.releasing;
    this.releasing = false;
    this.callbacks.button('fire', false);
    this.callbacks.button('ads', false);
    if (!wanted && this.enabled) this.callbacks.lockLost();
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    const pixels = e.deltaMode === 0 ? e.deltaY : e.deltaY * PIXELS_PER_LINE;
    this.callbacks.zoom(Math.max(-3, Math.min(3, pixels / WHEEL_NOTCH)));
  };
}
