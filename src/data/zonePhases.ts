/** One step of the shrinking circle. Times in seconds, lengths in metres. */
export interface ZonePhase {
  /** The blue circle stands still, then moves onto the white one. */ readonly wait: number; readonly shrink: number;
  /** Radius of the white circle, as a share of the first circle. */ readonly size: number;
  /** Health lost each second just outside the blue circle. */ readonly damage: number;
  /** The centre stays this far from closed courtyards. Must not grow from phase to phase. */ readonly keepOff: number;
}

/** 720 s in total. With a first circle of 650 m the edge never moves faster than 5 m/s, so a sprint (6 m/s) always escapes. */
export const ZONE_PHASES: readonly ZonePhase[] = [
  { wait: 130, shrink: 110, size: 0.615, damage: 0.6, keepOff: 40 },
  { wait: 85, shrink: 65, size: 0.37, damage: 1.2, keepOff: 40 },
  { wait: 70, shrink: 50, size: 0.208, damage: 2.5, keepOff: 40 },
  { wait: 50, shrink: 40, size: 0.108, damage: 4.5, keepOff: 40 },
  { wait: 30, shrink: 30, size: 0.046, damage: 7, keepOff: 38 },
  { wait: 25, shrink: 35, size: 0, damage: 10, keepOff: 30 },
];

export const ZONE = {
  /** Warning before the circle starts to move. */ notice: 30,
  /** Damage doubles over this distance outside, and grows no further. */ farAt: 250,
  /** Circles up to this radius get a centre where a person can stand. */ standableBelow: 60,
  /** Room between the centre and water. */ waterGap: 6,
  tries: 240,
} as const;

/** Aeroplanes and supply drops. Metres, metres per second, seconds. */
export const PLANES = {
  start: 3, altitude: 260, speed: 55, /** How far outside the circle the line begins and ends. */ lead: 300,
  /** Farthest the line passes from the middle, as a share of the radius. */ offset: 0.4,
  humEvery: 0.8, humReach: 900,
  supplyFromPhase: 2, supplyFirst: [8, 25], supplyEvery: [100, 140], supplyAltitude: 140, /** No drops into a smaller circle. */ supplyMinRadius: 25,
  /** Share of the white circle that is used. */ supplySpread: 0.85, retry: 4, tries: 80,
} as const;

export const SUPPLY = { fall: 6, smokeSeconds: 100, landReach: 160, clearRadius: 1.4, closedMargin: 5 } as const;
