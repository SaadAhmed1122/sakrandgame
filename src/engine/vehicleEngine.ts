import { TICK } from '../core/contracts';
import type { VehicleTuning } from './tunings';

const SHIFT_SECONDS = 0.18;
const SHIFT_PULL = 0.35;
const UPSHIFT = 0.93;
/** Shift down when the lower gear would turn at no more than this share of maxRpm. */
const DOWNSHIFT = 0.68;
/** Revs per second of change relative to maxRpm: how quickly the needle and sound follow. */
const RPM_FOLLOW = 9;

/** Engine pull and an automatic gearbox. Gears shape sound and a brief dip in pull, not top speed. */
export class VehicleEngine {
  rpm: number;
  gear = 0;
  private shiftLeft = 0;
  /** Air drag that balances full power exactly at top speed. */
  private readonly drag: number;

  constructor(private readonly tuning: VehicleTuning) {
    this.rpm = tuning.idleRpm;
    const balance = Math.min(tuning.launch, tuning.power / tuning.topSpeed) - tuning.rolling;
    this.drag = Math.max(0, balance) / tuning.topSpeed ** 2;
  }

  /** Forward acceleration (m/s²) for a throttle of 0..1. */
  pull(speed: number, throttle: number): number {
    const t = this.tuning, v = Math.abs(speed);
    if (v >= t.topSpeed * 1.01) return 0;
    const full = Math.min(t.launch, t.power / Math.max(v, 1));
    return full * throttle * (this.shiftLeft > 0 ? SHIFT_PULL : 1);
  }

  /** Always positive; opposes the motion. */
  resistance(speed: number, throttle: number, grip: number): number {
    const t = this.tuning, v = Math.abs(speed);
    const coasting = t.engineBraking * (1 - throttle) * (0.35 + 0.65 * Math.min(1, v / t.topSpeed));
    const looseGround = Math.max(0, 0.75 - grip) * 3 * t.softGround;
    return t.rolling + this.drag * v * v + coasting + looseGround;
  }

  update(speed: number, throttle: number): void {
    const t = this.tuning, v = Math.abs(speed);
    this.shiftLeft = Math.max(0, this.shiftLeft - TICK);
    const share = (gear: number): number => v / (t.gears[gear] * t.topSpeed);
    if (this.shiftLeft === 0) {
      if (speed > 0 && this.gear < t.gears.length - 1 && share(this.gear) > UPSHIFT) this.shift(1);
      else if (this.gear > 0 && share(this.gear - 1) < DOWNSHIFT) this.shift(-1);
    }
    // The clutch slips when pulling away, so revs rise before the wheels do.
    const launch = t.idleRpm + (t.maxRpm - t.idleRpm) * 0.3 * throttle;
    const target = Math.min(t.maxRpm, Math.max(launch, share(this.gear) * t.maxRpm));
    this.rpm += (target - this.rpm) * (1 - Math.exp(-RPM_FOLLOW * TICK));
  }

  reset(): void {
    this.gear = 0;
    this.shiftLeft = 0;
    this.rpm = this.tuning.idleRpm;
  }

  private shift(by: number): void {
    this.gear += by;
    if (by > 0) this.shiftLeft = SHIFT_SECONDS;
  }
}
