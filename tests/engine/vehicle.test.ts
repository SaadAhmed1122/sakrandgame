import { describe, expect, it } from 'vitest';
import { TICK, VEHICLE_IDS, wrapAngle, type CollisionService, type StaticBox, type VehicleId } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { createRng } from '../../src/engine/rng';
import { TUNINGS } from '../../src/engine/tunings';
import { VehicleBody, type VehicleControls } from '../../src/engine/vehicleBody';
import { fakeCity } from './helpers';

const drive = (over: Partial<VehicleControls> = {}): VehicleControls => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...over });
const empty = createCollision();
const spawn = (id: VehicleId, collision: CollisionService = empty, yaw = 0, height?: (x: number, z: number) => number): VehicleBody => new VehicleBody(id, 0, 0, yaw, fakeCity(height), collision);
const run = (v: VehicleBody, seconds: number, c: VehicleControls, grip = 1, each?: () => void): void => {
  for (let t = 0; t < seconds; t += TICK) { v.step(c, grip); each?.(); }
};
const wall = (over: Partial<StaticBox> = {}): CollisionService => {
  const c = createCollision();
  c.addBox({ x: 0, z: 0, hw: 300, hd: 2, yaw: 0, y0: 0, y1: 5, vehiclesOnly: false, ...over });
  c.finalize();
  return c;
};
const allFinite = (v: VehicleBody): boolean => [...Object.values(v.pose), ...Object.values(v.trailer ?? {}), v.speed, v.rpm, v.steer, v.wheelSpin].every(Number.isFinite);
const kmh = { motorbike: 100, rickshaw: 55, van: 95, sedan: 150, hatchback: 125, truck: 85, tractor_trolley: 38, bus: 95, police_pickup: 150, ambulance: 130, chingchi: 48, loader: 90, donkey_cart: 22 };

describe.each(VEHICLE_IDS)('%s', (id) => {
  const t = TUNINGS[id];

  it('reaches top speed on a straight, shifts through the gears and brakes to a stop', () => {
    const v = spawn(id);
    let t60 = NaN, t90 = NaN, gear = 1;
    for (let s = 0; s < 60; s += TICK) {
      v.step(drive({ throttle: 1 }), 1);
      if (Number.isNaN(t60) && v.speed >= 60 / 3.6) t60 = s;
      if (Number.isNaN(t90) && v.speed >= t.topSpeed * 0.9) t90 = s;
      expect(v.gear).toBeGreaterThanOrEqual(gear);
      gear = v.gear;
      expect(v.rpm).toBeLessThanOrEqual(t.maxRpm);
    }
    const share = (v.speed * 3.6) / kmh[id];
    expect(share).toBeGreaterThan(0.9); expect(share).toBeLessThan(1.05);
    expect(gear).toBe(t.gears.length);
    expect(Math.abs(v.pose.x)).toBeLessThan(0.01);
    expect(v.wheelSpin).toBeGreaterThan(0);
    const top = v.speed * 3.6, from = v.pose.z;
    let stop = 0;
    while (v.speed > 0.01 && stop < 12) { v.step(drive({ brake: 1 }), 1); stop += TICK; }
    expect(stop).toBeLessThan(8);
    expect(v.braking).toBe(true);
    const c = spawn(id);
    let min = Infinity, max = -Infinity;
    run(c, 40, drive({ steer: 1 }), 1, () => { if (c.speed < 1.5) c.speed = 1.5; });
    run(c, 60, drive({ steer: 1 }), 1, () => { if (c.speed < 1.5) c.speed = 1.5; min = Math.min(min, c.pose.x); max = Math.max(max, c.pose.x); });
    const circle = max - min + t.width;
    expect(circle).toBeLessThan(t.length * 2.2 + 6);
    console.info(`[measure] ${id}: 0-60 ${t60.toFixed(1)} s, 0-90% ${t90.toFixed(1)} s, top ${top.toFixed(0)} km/h, full stop ${stop.toFixed(1)} s ${(v.pose.z - from).toFixed(0)} m, turning circle ${circle.toFixed(1)} m`);
  });

  it('turns right with steer +1 (yaw falls), left with -1, and mirrors in reverse', () => {
    for (const steer of [1, -1]) {
      const v = spawn(id);
      run(v, 2, drive({ throttle: 0.6 }));
      run(v, 1, drive({ throttle: 0.6, steer }));
      expect(Math.sign(v.pose.yaw)).toBe(-steer);
      expect(Math.sign(v.pose.x)).toBe(-steer);
      expect(Math.sign(v.steer)).toBe(-steer);
      const r = spawn(id);
      run(r, 2, drive({ brake: 1 }));
      expect(r.speed).toBeLessThan(-0.5);
      run(r, 1, drive({ brake: 1, steer }));
      expect(Math.sign(r.pose.yaw)).toBe(steer);
    }
  });

  it('stays stable at full lock and top speed, and straightens afterwards', () => {
    const v = spawn(id);
    run(v, 45, drive({ throttle: 1 }));
    let slide = 0, turned = 0, last = v.pose.yaw;
    run(v, 6, drive({ throttle: 1, steer: 1 }), 1, () => {
      slide = Math.max(slide, Math.abs(Math.atan2(v.slip, v.speed)));
      turned -= wrapAngle(v.pose.yaw - last);
      last = v.pose.yaw;
    });
    expect(slide).toBeLessThan(0.35);
    expect(turned).toBeGreaterThan(0.7);
    expect(Math.abs(v.pose.roll)).toBeLessThan(id === 'motorbike' ? 1 : 0.2);
    if (id === 'motorbike') expect(v.pose.roll).toBeGreaterThan(0.3);
    run(v, 2, drive({ throttle: 1 }));
    const yaw = v.pose.yaw;
    run(v, 1, drive({ throttle: 1 }));
    expect(Math.abs(wrapAngle(v.pose.yaw - yaw))).toBeLessThan(0.02);
    expect(Math.abs(v.pose.roll)).toBeLessThan(0.04);
    expect(allFinite(v)).toBe(true);
  });

  it.each([0.35, 0.7, 1.0])('slides along a wall met at %f rad', (angle) => {
    const v = spawn(id, wall({ z: 14 }), angle);
    let hit = 0;
    const c = drive({ throttle: 0.7 });
    for (let s = 0; s < 9; s += TICK) {
      hit = Math.max(hit, (v.step(c, 1)?.impulse ?? 0) / t.mass);
      // Every corner of the body stays out of the wall, give or take the rounding of the circles.
      for (const end of [-1, 1]) expect(v.pose.z + end * Math.cos(v.pose.yaw) * (t.length - t.width) * 0.5).toBeLessThan(12 - t.width * 0.35);
    }
    const x = v.pose.x;
    run(v, 1, c);
    expect(hit).toBeGreaterThan(0.4);
    expect(v.pose.x - x).toBeGreaterThan(2);
    expect(Math.abs(wrapAngle(v.pose.yaw - Math.PI / 2))).toBeLessThan(0.15);
  });

  it('stops at a wall head on, reports it, and can back away', () => {
    const v = spawn(id, wall({ z: 60 }));
    let hit = 0;
    for (let s = 0; s < 14; s += TICK) hit = Math.max(hit, v.step(drive({ throttle: 1 }), 1)?.impulse ?? 0);
    expect(hit / t.mass).toBeGreaterThan(5);
    expect(v.pose.z).toBeLessThan(58 - t.length / 2 + 0.2);
    expect(Math.abs(v.speed)).toBeLessThan(1);
    const z = v.pose.z;
    run(v, 4, drive({ brake: 1 }));
    expect(v.pose.z).toBeLessThan(z - 2);
  });

  it('climbs the flyover ramp, follows its slope and stays parked on it', () => {
    const ramp = (_x: number, z: number): number => Math.min(6.6, Math.max(0, (z - 60) * 0.085));
    const v = spawn(id, empty, 0, ramp);
    let steepest = 0;
    while (v.pose.z < 100) { v.step(drive({ throttle: 1 }), 1); steepest = Math.min(steepest, v.pose.pitch); }
    expect(steepest).toBeLessThan(-0.05);
    expect(Math.abs(v.pose.y - ramp(0, v.pose.z))).toBeLessThan(0.2);
    v.speed = 0;
    run(v, 1, drive({ handbrake: true }));
    const z = v.pose.z;
    run(v, 5, drive());
    expect(Math.abs(v.pose.z - z)).toBeLessThan(0.05);
    run(v, 25, drive({ throttle: 1 }));
    expect(v.pose.y).toBeCloseTo(6.6, 1);
  });

  it('survives random driving among obstacles', () => {
    const rng = createRng(77), c = createCollision();
    for (let i = 0; i < 500; i++) c.addBox({ x: rng() * 300 - 150, z: rng() * 300 - 150, hw: 1 + rng() * 3, hd: 1 + rng() * 3, yaw: rng() * 6, y0: 0, y1: 4, vehiclesOnly: false });
    for (const [x, z, yaw] of [[0, 160, 0], [0, -160, 0], [160, 0, Math.PI / 2], [-160, 0, Math.PI / 2]]) c.addBox({ x, z, yaw, hw: 170, hd: 3, y0: 0, y1: 5, vehiclesOnly: false });
    const v = spawn(id, c);
    const controls = drive();
    for (let i = 0; i < 60 * 90; i++) {
      if (i % 40 === 0) Object.assign(controls, { throttle: rng() > 0.3 ? 1 : 0, brake: rng() > 0.7 ? 1 : 0, steer: rng() * 2 - 1, handbrake: rng() > 0.85 });
      if (i % 600 === 0) v.applyImpulse((rng() - 0.5) * 12 * t.mass, (rng() - 0.5) * 12 * t.mass, v.pose.x + rng(), v.pose.z + rng());
      v.step(controls, 0.4 + rng() * 0.6);
      expect(allFinite(v)).toBe(true);
      expect(Math.max(Math.abs(v.pose.x), Math.abs(v.pose.z))).toBeLessThan(160);
      expect(Math.hypot(v.speed, v.slip)).toBeLessThan(t.topSpeed * 1.1 + 12);
    }
  });
});

describe('details', () => {
  it('slides along a wall in reverse too', () => {
    const v = spawn('van', wall({ z: -12 }), 0.7);
    run(v, 8, drive({ brake: 1 }));
    const x = v.pose.x;
    run(v, 1, drive({ brake: 1 }));
    expect(x - v.pose.x).toBeGreaterThan(1.5);
    expect(v.pose.z).toBeGreaterThan(-10);
  });

  it('is turned by an off-centre blow: a push to the left at the nose turns left', () => {
    const v = spawn('sedan');
    v.applyImpulse(3 * TUNINGS.sedan.mass, 0, 0, 2);
    run(v, 0.2, drive());
    expect(v.pose.yaw).toBeGreaterThan(0.1);
    expect(v.pose.x).toBeGreaterThan(0.2);
    run(v, 3, drive());
    expect(Math.abs(v.slip)).toBeLessThan(0.05);
  });

  it('slides with the handbrake and recovers', () => {
    const v = spawn('sedan');
    run(v, 4, drive({ throttle: 1 }));
    let slide = 0;
    run(v, 0.8, drive({ steer: 1, handbrake: true }), 1, () => { slide = Math.max(slide, Math.abs(Math.atan2(v.slip, v.speed))); });
    expect(slide).toBeGreaterThan(0.2);
    run(v, 2, drive({ throttle: 1 }));
    expect(Math.abs(Math.atan2(v.slip, v.speed))).toBeLessThan(0.05);
    expect(v.speed).toBeGreaterThan(3);
  });

  it('needs a held, firm brake to reverse, and never does with the handbrake', () => {
    const v = spawn('van');
    run(v, 0.2, drive({ brake: 1 })); expect(v.speed).toBe(0);
    run(v, 3, drive({ brake: 0.5 })); expect(v.speed).toBe(0);
    run(v, 3, drive({ brake: 1, handbrake: true })); expect(v.speed).toBe(0);
    run(v, 2, drive({ brake: 1 })); expect(v.speed).toBeLessThan(-1); expect(v.gear).toBe(-1);
    run(v, 3, drive({ throttle: 1 })); expect(v.speed).toBeGreaterThan(1);
  });

  it('slips and slows more on loose ground', () => {
    const road = spawn('sedan'), field = spawn('sedan');
    run(road, 10, drive({ throttle: 1 })); run(field, 10, drive({ throttle: 1 }), 0.45);
    expect(field.speed).toBeLessThan(road.speed * 0.9);
  });

  it('takes off over a sharp bank and lands', () => {
    const v = spawn('sedan', empty, 0, (_x, z) => (z > 150 && z < 160 ? (z - 150) * 0.15 : 0));
    let flew = false;
    run(v, 14, drive({ throttle: 1 }), 1, () => { if (!v.onGround) flew = true; });
    expect(flew).toBe(true);
    expect(v.onGround).toBe(true);
    expect(v.pose.y).toBeCloseTo(0, 2);
    expect(Math.abs(v.pose.pitch)).toBeLessThan(0.05);
  });

  it('reads bad controls as released', () => {
    const v = spawn('sedan');
    run(v, 1, { throttle: Number.NaN, brake: Number.NaN, steer: Number.NaN, handbrake: false });
    expect(allFinite(v)).toBe(true);
    expect(v.speed).toBe(0);
  });

  it('keeps yaw differences small for interpolation and clears them on teleport', () => {
    const v = spawn('van');
    run(v, 30, drive({ throttle: 0.4, steer: 1 }), 1, () => expect(Math.abs(v.pose.yaw - v.pose.pyaw)).toBeLessThan(0.2));
    v.teleport(40, -20, 9);
    expect(v.pose).toMatchObject({ x: 40, z: -20, px: 40, pz: -20 });
    expect(v.pose.pyaw).toBe(v.pose.yaw);
    expect(v.speed).toBe(0);
  });
});

describe('trolley', () => {
  /** Distance between the tractor's hitch and the drawbar eye. */
  const hitchError = (v: VehicleBody): number => {
    const p = v.pose, q = v.trailer, t = TUNINGS.tractor_trolley.trailer;
    if (!q || !t) throw new Error('trailer expected');
    return Math.hypot(p.x - Math.sin(p.yaw) * t.hitchBack - q.x - Math.sin(q.yaw) * (t.length / 2), p.z - Math.cos(p.yaw) * t.hitchBack - q.z - Math.cos(q.yaw) * (t.length / 2));
  };
  const bend = (v: VehicleBody): number => Math.abs(wrapAngle((v.trailer?.yaw ?? 0) - v.pose.yaw));

  it('follows through turns, straightens and stays on the hitch', () => {
    const v = spawn('tractor_trolley');
    run(v, 5, drive({ throttle: 1 }), 1, () => expect(hitchError(v)).toBeLessThan(1e-6));
    run(v, 5, drive({ throttle: 0.6, steer: 0.5 }), 1, () => expect(hitchError(v)).toBeLessThan(1e-6));
    expect(bend(v)).toBeGreaterThan(0.1); expect(bend(v)).toBeLessThan(1.2);
    run(v, 6, drive({ throttle: 1 }));
    expect(bend(v)).toBeLessThan(0.03);
  });

  it('jackknifes to the limit in reverse and pulls straight again', () => {
    const v = spawn('tractor_trolley');
    run(v, 12, drive({ brake: 1, steer: 0.6 }), 1, () => expect(bend(v)).toBeLessThanOrEqual(1.3 + 1e-6));
    expect(bend(v)).toBeGreaterThan(1);
    run(v, 15, drive({ throttle: 1 }));
    expect(bend(v)).toBeLessThan(0.05);
  });

  it('stays out of walls when it cuts a corner', () => {
    const v = spawn('tractor_trolley', wall({ x: -9, z: 12, hw: 5, hd: 6 }));
    let worst = 0;
    run(v, 12, drive({ throttle: 0.7 }), 1, () => {
      const q = v.trailer;
      if (q) worst = Math.max(worst, Math.min(-4 - (q.x - 1.15 * Math.abs(Math.cos(q.yaw))), 18 - q.z, q.z - 6));
      v.step(drive({ throttle: 0.7, steer: v.pose.z > 17 && v.pose.yaw > -1.5 ? 1 : 0 }), 1);
      expect(hitchError(v)).toBeLessThan(1e-6);
    });
    expect(allFinite(v)).toBe(true);
    expect(worst).toBeLessThan(0.5);
    expect(Math.hypot(v.pose.x, v.pose.z)).toBeGreaterThan(20);
  });
});

describe('cost', () => {
  it('steps every vehicle in a few microseconds', () => {
    const rng = createRng(4), c = createCollision();
    for (let i = 0; i < 110_000; i++) c.addBox({ x: rng() * 7900 - 3950, z: rng() * 7700 - 3850, hw: 2 + rng() * 3, hd: 3.5, yaw: rng() * 6, y0: 0, y1: 5, vehiclesOnly: false });
    const cars = Array.from({ length: 27 }, (_, i) => spawn(VEHICLE_IDS[i % VEHICLE_IDS.length], c));
    cars.forEach((v) => v.teleport(rng() * 6000 - 3000, rng() * 6000 - 3000, rng() * 6));
    const controls = drive({ throttle: 0.8, steer: 0.2 });
    for (let i = 0; i < 600; i++) for (const v of cars) v.step(controls, 1);
    const start = performance.now();
    for (let i = 0; i < 1200; i++) for (const v of cars) v.step(controls, 1);
    const micros = ((performance.now() - start) * 1000) / (1200 * cars.length);
    console.info(`[measure] vehicle step: ${micros.toFixed(2)} us each, ${((micros * 26) / 1000).toFixed(3)} ms for 26`);
    expect(micros).toBeLessThan(25);
  });
});

describe('body sway', () => {
  it('is the whole tilt on flat ground, so wheels drawn without it stay level', () => {
    const v = spawn('sedan');
    run(v, 4, drive({ throttle: 1 })); run(v, 0.4, drive({ brake: 1, steer: 1 }));
    expect(v.swayPitch).toBeGreaterThan(0.02);
    expect(Math.abs(v.swayRoll)).toBeGreaterThan(0.005);
    expect(v.pose.pitch - v.swayPitch).toBeCloseTo(0, 5); expect(v.pose.roll - v.swayRoll).toBeCloseTo(0, 5);
  });
  it('leaves out the lean of a motorbike, whose wheels lean with it', () => {
    const v = spawn('motorbike');
    run(v, 3, drive({ throttle: 1 })); run(v, 1, drive({ throttle: 0.5, steer: 1 }));
    expect(Math.abs(v.pose.roll)).toBeGreaterThan(0.1); expect(v.swayRoll).toBe(0);
  });
});
