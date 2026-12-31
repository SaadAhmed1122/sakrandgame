import type { VehicleId } from '../core/contracts';

export interface TrailerTuning {
  length: number; width: number;
  /** Hitch behind the centre of the towing vehicle. */
  hitchBack: number;
  /** Drawbar eye to axle: longer follows more lazily. */
  drawbar: number;
  /** Largest angle between vehicle and trailer, radians. */
  maxAngle: number;
}

/** SI units. Accelerations are per unit mass, so changing mass alone affects only collisions. */
export interface VehicleTuning {
  mass: number; length: number; width: number; height: number;
  wheelbase: number; wheelRadius: number;
  topSpeed: number; reverseSpeed: number;
  /** Strongest pull at low speed, m/s². */
  launch: number;
  /** Engine power per kilogram, W/kg: decides acceleration at speed and on slopes. */
  power: number;
  brake: number;
  /** Rolling resistance and extra slowing without throttle, m/s². */
  rolling: number; engineBraking: number;
  /** Sideways grip of each axle as a fraction of g. More at the rear means stable understeer. */
  gripFront: number; gripRear: number;
  /** Rear grip left while the handbrake is on, 0..1. */
  handbrakeGrip: number;
  /** Largest wheel angle, and seconds from centre to full lock. */
  maxSteer: number; steerTime: number;
  /** Share of loose-surface drag this vehicle feels; tractor tyres barely notice. */
  softGround: number;
  idleRpm: number; maxRpm: number;
  /** Top speed of each gear as a fraction of topSpeed. */
  gears: readonly number[];
  /** Body tilt in radians per m/s², and spring frequency (rad/s). */
  rollGain: number; pitchGain: number; springRate: number;
  /** Two-wheelers lean into the turn instead of rolling outwards. */
  leans: boolean;
  trailer: TrailerTuning | null;
}

const kmh = (v: number): number => v / 3.6;

const CAR: VehicleTuning = {
  mass: 1150, length: 4.6, width: 1.75, height: 1.45, wheelbase: 2.65, wheelRadius: 0.31,
  topSpeed: kmh(150), reverseSpeed: 9, launch: 4.2, power: 80, brake: 8.8, rolling: 0.16, engineBraking: 0.7,
  gripFront: 0.92, gripRear: 1.02, handbrakeGrip: 0.35, maxSteer: 0.6, steerTime: 0.24, softGround: 1,
  idleRpm: 850, maxRpm: 6200, gears: [0.22, 0.4, 0.6, 0.8, 1.02], rollGain: 0.0065, pitchGain: 0.0065, springRate: 9, leans: false, trailer: null,
};

export const TUNINGS: Readonly<Record<VehicleId, VehicleTuning>> = {
  sedan: CAR,
  hatchback: {
    ...CAR, mass: 650, length: 3.3, width: 1.4, height: 1.41, wheelbase: 2.15, wheelRadius: 0.265,
    topSpeed: kmh(125), launch: 3.6, power: 52, brake: 7.8, gripFront: 0.84, gripRear: 0.94, maxSteer: 0.64,
    maxRpm: 6000, gears: [0.26, 0.48, 0.74, 1.02], rollGain: 0.009, pitchGain: 0.008,
  },
  motorbike: {
    ...CAR, mass: 190, length: 2.0, width: 0.75, height: 1.1, wheelbase: 1.3, wheelRadius: 0.29,
    topSpeed: kmh(100), reverseSpeed: 1.6, launch: 4.6, power: 54, brake: 7.6, rolling: 0.18, engineBraking: 0.9,
    gripFront: 0.86, gripRear: 0.98, handbrakeGrip: 0.5, maxSteer: 0.62, steerTime: 0.2, softGround: 0.8,
    idleRpm: 1300, maxRpm: 8500, gears: [0.32, 0.54, 0.78, 1.02], pitchGain: 0.009, leans: true,
  },
  rickshaw: {
    ...CAR, mass: 420, length: 2.7, width: 1.3, height: 1.8, wheelbase: 1.95, wheelRadius: 0.22,
    topSpeed: kmh(55), reverseSpeed: 3, launch: 2.4, power: 18, brake: 5.8, rolling: 0.2, engineBraking: 0.8,
    gripFront: 0.62, gripRear: 0.72, handbrakeGrip: 0.55, maxSteer: 0.72, steerTime: 0.24, softGround: 1,
    idleRpm: 1400, maxRpm: 6500, gears: [0.3, 0.52, 0.76, 1.02], rollGain: 0.013, pitchGain: 0.009, springRate: 10,
  },
  van: {
    ...CAR, mass: 900, length: 3.3, width: 1.45, height: 1.9, wheelbase: 2.0, wheelRadius: 0.27,
    topSpeed: kmh(95), reverseSpeed: 6, launch: 3.0, power: 36, brake: 7.2, gripFront: 0.76, gripRear: 0.86,
    handbrakeGrip: 0.45, maxSteer: 0.62, steerTime: 0.27, maxRpm: 5400, gears: [0.28, 0.5, 0.75, 1.02], rollGain: 0.011, pitchGain: 0.009, springRate: 8.5,
  },
  truck: {
    ...CAR, mass: 11000, length: 8.5, width: 2.5, height: 3.8, wheelbase: 4.9, wheelRadius: 0.5,
    topSpeed: kmh(85), reverseSpeed: 4, launch: 1.8, power: 18, brake: 5.2, rolling: 0.14, engineBraking: 0.55,
    gripFront: 0.58, gripRear: 0.68, handbrakeGrip: 0.6, maxSteer: 0.62, steerTime: 0.48, softGround: 0.7,
    idleRpm: 600, maxRpm: 2600, gears: [0.14, 0.25, 0.4, 0.58, 0.79, 1.02], rollGain: 0.012, pitchGain: 0.01, springRate: 5.5,
  },
  tractor_trolley: {
    ...CAR, mass: 5200, length: 3.6, width: 1.9, height: 2.4, wheelbase: 2.1, wheelRadius: 0.7,
    topSpeed: kmh(38), reverseSpeed: 2.6, launch: 1.7, power: 11, brake: 4.4, rolling: 0.22, engineBraking: 0.9,
    gripFront: 0.62, gripRear: 0.74, handbrakeGrip: 0.8, maxSteer: 0.52, steerTime: 0.4, softGround: 0.2,
    idleRpm: 700, maxRpm: 2300, gears: [0.24, 0.44, 0.7, 1.02], rollGain: 0.009, pitchGain: 0.012, springRate: 7,
    trailer: { length: 5.5, width: 2.3, hitchBack: 1.85, drawbar: 3.3, maxAngle: 1.3 },
  },
  bus: {
    ...CAR, mass: 12500, length: 11, width: 2.5, height: 3.3, wheelbase: 5.8, wheelRadius: 0.5,
    topSpeed: kmh(95), reverseSpeed: 4, launch: 1.7, power: 20, brake: 5.0, rolling: 0.13, engineBraking: 0.55,
    gripFront: 0.58, gripRear: 0.68, handbrakeGrip: 0.6, maxSteer: 0.7, steerTime: 0.48, softGround: 0.9,
    idleRpm: 600, maxRpm: 2500, gears: [0.14, 0.25, 0.4, 0.58, 0.79, 1.02], rollGain: 0.013, pitchGain: 0.009, springRate: 5.2,
  },
  police_pickup: {
    ...CAR, mass: 1950, length: 5.2, width: 1.85, height: 1.9, wheelbase: 3.1, wheelRadius: 0.38,
    topSpeed: kmh(150), launch: 4.6, power: 88, brake: 9, gripFront: 0.96, gripRear: 1.06, maxSteer: 0.62, softGround: 0.6,
    maxRpm: 4800, rollGain: 0.0085, pitchGain: 0.0075, springRate: 8,
  },
  ambulance: {
    ...CAR, mass: 2400, length: 4.8, width: 1.9, height: 2.3, wheelbase: 2.8, wheelRadius: 0.34,
    topSpeed: kmh(130), launch: 3.5, power: 60, brake: 7.8, gripFront: 0.8, gripRear: 0.9, maxSteer: 0.62, steerTime: 0.28,
    maxRpm: 4400, rollGain: 0.0105, pitchGain: 0.008, springRate: 7.5,
  },
  chingchi: {
    ...CAR, mass: 460, length: 2.95, width: 1.3, height: 2.02, wheelbase: 1.86, wheelRadius: 0.27,
    topSpeed: kmh(48), reverseSpeed: 2, launch: 2.1, power: 14, brake: 5.2, rolling: 0.22, engineBraking: 0.9,
    gripFront: 0.6, gripRear: 0.7, handbrakeGrip: 0.55, maxSteer: 0.7, steerTime: 0.26, softGround: 1,
    idleRpm: 1300, maxRpm: 7500, gears: [0.3, 0.52, 0.76, 1.02], rollGain: 0.014, pitchGain: 0.01, springRate: 9.5,
  },
  loader: {
    ...CAR, mass: 1250, length: 3.3, width: 1.42, height: 1.87, wheelbase: 1.92, wheelRadius: 0.27,
    topSpeed: kmh(90), reverseSpeed: 6, launch: 2.7, power: 30, brake: 6.8, gripFront: 0.74, gripRear: 0.84,
    handbrakeGrip: 0.45, maxSteer: 0.62, steerTime: 0.27, maxRpm: 5400, gears: [0.28, 0.5, 0.75, 1.02], rollGain: 0.011, pitchGain: 0.009, springRate: 8,
  },
  // A donkey at a fast trot. "Engine speed" is only its effort.
  donkey_cart: {
    ...CAR, mass: 420, length: 3.7, width: 1.25, height: 1.47, wheelbase: 2.0, wheelRadius: 0.3,
    topSpeed: kmh(22), reverseSpeed: 0.9, launch: 1.9, power: 9, brake: 3.6, rolling: 0.3, engineBraking: 0.8,
    gripFront: 0.7, gripRear: 0.8, handbrakeGrip: 0.9, maxSteer: 0.7, steerTime: 0.45, softGround: 0.5,
    idleRpm: 100, maxRpm: 1000, gears: [1.02], rollGain: 0.006, pitchGain: 0.005, springRate: 8,
  },
};
