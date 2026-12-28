import type { Settings } from '../../core/contracts';
import type { TouchState } from '../core/types';
import { h } from '../core/dom';

const WHEEL_LOCK = 1.9; // radians of turn for full lock
type MotionEventClass = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/** The on-screen wheel. It springs back when released. */
export class SteerWheel {
  readonly el = h('div.wheel', { hidden: true }, h('i', null));
  private pointer: number | null = null;
  private last = 0; private turn = 0;

  constructor(private readonly state: TouchState) {
    const angle = (e: PointerEvent): number => { const r = this.el.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
    this.el.addEventListener('pointerdown', (e) => {
      if (this.pointer !== null) return;
      this.el.setPointerCapture(e.pointerId);
      this.pointer = e.pointerId; this.last = angle(e);
      e.stopPropagation();
    });
    this.el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointer) return;
      const now = angle(e);
      let d = now - this.last;
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      this.last = now;
      this.turn = Math.max(-WHEEL_LOCK, Math.min(WHEEL_LOCK, this.turn + d));
    });
    const end = (e: PointerEvent): void => { if (e.pointerId === this.pointer) this.pointer = null; };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.el.addEventListener(type, end);
  }

  update(dt: number): void {
    if (this.el.hidden) return;
    if (this.pointer === null && this.turn !== 0) { this.turn *= Math.exp(-dt * 9); if (Math.abs(this.turn) < 0.01) this.turn = 0; }
    this.state.steer = this.turn / WHEEL_LOCK;
    this.el.style.setProperty('--turn', `${this.turn}rad`);
  }

  release(): void { this.pointer = null; this.turn = 0; }
}

/** Steering by tilting the phone. iOS asks for permission, which needs a tap. */
export class TiltSteer {
  private value = 0;
  private listening = false;
  denied = false;

  private readonly onTilt = (e: DeviceOrientationEvent): void => {
    const turn = screen.orientation?.angle ?? 0;
    const raw = turn === 90 ? e.beta : turn === 270 || turn === -90 ? -(e.beta ?? 0) : turn === 180 ? -(e.gamma ?? 0) : e.gamma;
    if (raw === null || raw === undefined) return;
    const dead = Math.abs(raw) < 2.5 ? 0 : raw - Math.sign(raw) * 2.5;
    const want = Math.max(-1, Math.min(1, dead / 24));
    this.value += (want - this.value) * 0.35;
  };

  async start(): Promise<void> {
    if (this.listening) return;
    const type = window.DeviceOrientationEvent as MotionEventClass | undefined;
    if (!type) { this.denied = true; return; }
    try {
      if (type.requestPermission && (await type.requestPermission()) !== 'granted') { this.denied = true; return; }
    } catch (err) {
      console.warn('Tilt steering needs a tap to ask for permission', err);
      return;
    }
    this.denied = false;
    this.listening = true;
    window.addEventListener('deviceorientation', this.onTilt);
  }

  stop(): void {
    if (this.listening) window.removeEventListener('deviceorientation', this.onTilt);
    this.listening = false;
    this.value = 0;
  }

  apply(state: TouchState, mode: Settings['steerMode'], driving: boolean): void {
    if (mode === 'tilt' && driving && this.listening) state.steer = this.value;
  }
}
