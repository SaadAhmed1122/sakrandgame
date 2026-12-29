import { describe, expect, it } from 'vitest';
import type { StaticBox } from '../../src/core/contracts';
import type { Match } from '../../src/gameplay/battle/arena';
import { Rng } from '../../src/gameplay/random';
import { arm, battle, DT, FAR } from './battleRig';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
function alone(boxes: readonly Partial<StaticBox>[] = []) {
  const rig = battle({ boxes }), { me } = rig.m;
  rig.m.body.place(me, FAR.x, 0, FAR.z, 0);
  rig.step();
  return { ...rig, me, p: me.view.pose };
}

describe('jump from the aeroplane', () => {
  it('brings 40 fighters to free ground, for 20 seeds', () => {
    let longest = 0, roofs = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const rng = new Rng(seed * 77), leave = new Map<number, number>();
      const think = (m: Match): void => {
        for (const f of m.fighters) {
          if (!leave.has(f.id)) leave.set(f.id, rng.range(3, 45));
          f.cmd.jump = m.time > leave.get(f.id)! && f.mode === 'plane';
          if (m.tick % 90 === 0) { f.cmd.yaw = rng.range(-3, 3); f.cmd.moveY = rng.next(); f.cmd.moveX = rng.range(-0.7, 0.7); }
        }
      };
      const { m, step } = battle({ seed, think }), landed = new Set<number>();
      expect(m.me.view.visible).toBe(false);
      for (let i = 0; i < 60 * 110 && landed.size < 40; i++) {
        step();
        for (const f of m.fighters) {
          if (f.mode !== 'ground' || landed.has(f.id)) continue;
          landed.add(f.id); longest = Math.max(longest, m.time);
          const p = f.view.pose, where = `seed ${seed} fighter ${f.id} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
          if (p.y > 1.5) roofs++;
          expect(m.closed(p.x, p.z), where).toBe(false);
          if (p.y < 0.6) expect(m.city.isWater(p.x, p.z), where).toBe(false);
          m.collision.resolveCircle(p.x, p.z, p.y, 0.3, 1.7, false, push);
          expect(push.depth, where).toBeLessThan(0.02);
          expect(f.health, where).toBe(100);
          f.cmd.moveX = f.cmd.moveY = 0;
        }
      }
      expect(landed.size, `seed ${seed}`).toBe(40);
    }
    console.info(`last landing after ${longest.toFixed(0)} s, ${roofs} of 800 on roofs`);
  }, 20_000); // 20 whole landings: a busy computer needs more than the usual five seconds

  it('leaves a courtyard and a canal by itself, even when steered into them', () => {
    const { m, step } = battle({ seed: 2 }), me = m.me, p = me.view.pose, row = m.city.json.instances['LANDMARK_DargahPirZakri']![0]!, canal = m.city.json.canals[0]!.pts;
    const spots = [{ x: row[0], z: -row[1] - 25 }, ...canal.slice(1, 12).map(([x, y]) => ({ x, z: -y }))];
    for (const s of spots) {
      m.body.place(me, s.x, 60, s.z, 0); me.mode = 'chute'; me.view.pose.y = 60; me.cmd.moveY = 0;
      for (let i = 0; i < 4000 && me.mode === ('chute' as typeof me.mode); i++) step();
      expect(me.mode).toBe('ground');
      expect(m.closed(p.x, p.z)).toBe(false); if (p.y < 0.6) expect(m.city.isWater(p.x, p.z), `${s.x}, ${s.z}`).toBe(false);
    }
  });

  it('opens the parachute by itself or on demand, and shows it', () => {
    const { me, m, step, log } = alone();
    me.mode = 'fall'; me.view.pose.y = 260; step(30);
    expect(me.view).toMatchObject({ anim: 'skydive', chute: false, gun: null });
    step(60 * 5); expect(me.mode).toBe('chute'); expect(me.view).toMatchObject({ anim: 'chute', chute: true }); expect(me.view.pose.y).toBeGreaterThan(50);
    step(90); expect(me.vy).toBeCloseTo(-6);
    m.body.place(me, FAR.x, 0, FAR.z, 0); me.mode = 'fall'; me.view.pose.y = 260; me.cmd.jump = true; step(); expect(me.mode).toBe('chute');
    expect(log.noises.filter((n) => n.kind === 'chute')).toHaveLength(2);
  });
});

describe('on foot', () => {
  it('walks, runs, sprints and crouches at the right speeds, and slows down to aim and fire', () => {
    const { me, step } = alone(), speed = (): number => { step(90); return me.speed; };
    me.cmd.moveY = 0.4; expect(speed()).toBeCloseTo(1.4, 1); expect(me.view.anim).toBe('walk'); expect(me.view.animRate).toBeCloseTo(1, 1);
    me.cmd.moveY = 1; expect(speed()).toBeCloseTo(3.6, 1); expect(me.view.anim).toBe('run');
    me.cmd.sprint = true; expect(speed()).toBeCloseTo(6, 1); expect(me.view.anim).toBe('sprint');
    arm(me, 'rifle'); step(30); expect(me.view).toMatchObject({ anim: 'gun_sprint', gun: 'rifle' });
    me.cmd.sprint = false; me.cmd.ads = true; expect(speed()).toBeCloseTo(1.4, 1); expect(me.view.anim).toBe('gun_aim_walk');
    me.cmd.ads = false; me.cmd.crouch = true; expect(speed()).toBeCloseTo(1.5, 1); expect(me.view.anim).toBe('gun_crouch_walk');
    me.cmd.crouch = false; me.cmd.fire = true; expect(speed()).toBeCloseTo(2.2, 1); me.cmd.fire = false;
    me.boost = 100; me.cmd.sprint = true; step(60); expect(me.speed).toBeGreaterThan(6.2); expect(me.speed).toBeLessThan(6.4);
  });

  it('makes steps that are heard less when slow and low', () => {
    const { me, log, step } = alone(), reach = (): number => { log.noises.length = 0; step(120); const s = log.noises.filter((n) => n.kind === 'step'); expect(s.length).toBeGreaterThan(2); return s.at(-1)!.reach; };
    me.cmd.moveY = 1; me.cmd.crouch = true; expect(reach()).toBe(8); me.cmd.crouch = false; me.cmd.moveY = 0.4; expect(reach()).toBe(20); me.cmd.moveY = 1; expect(reach()).toBe(28); me.cmd.sprint = true; expect(reach()).toBe(35);
  });

  it('climbs edges up to 1.9 m and no higher, and does not climb into a wall', () => {
    for (const [y1, up] of [[0.3, true], [0.9, true], [1.5, true], [1.85, true], [2.1, false]] as const) {
      const { me, p, log, step } = alone([{ z: 6, hd: 5, y1 }]);
      me.cmd.moveY = 1; step(60); if (y1 > 0.35) expect(p.z).toBeLessThan(FAR.z + 0.75);
      me.cmd.jump = true; step(70); me.cmd.moveY = 0; step(30);
      expect(p.y > 0.2, `${y1} m`).toBe(up);
      if (up) { expect(p.y).toBeCloseTo(y1, 2); me.cmd.moveY = -0.4; log.noises.length = 0; step(40); expect(log.noises.find((n) => n.kind === 'step')?.surface).toBe('roof'); }
    }
    const { me, p, step } = alone([{ z: 3, hd: 2, y1: 1.2 }, { z: 3.2, hd: 2, y1: 4 }]);
    me.cmd.moveY = 1; step(60); me.cmd.jump = true; step(90);
    expect(p.y).toBeLessThan(0.5); expect(p.z).toBeLessThan(FAR.z + 0.75);
  });

  it('goes over a thin wall and down on the other side', () => {
    const { me, p, step } = alone([{ z: 2, hd: 0.1, y1: 1.4 }]);
    me.cmd.moveY = 1; step(60); me.cmd.jump = true; step(150);
    expect(p.z).toBeGreaterThan(FAR.z + 2.5); expect(p.y).toBeCloseTo(0, 2);
  });

  it('is hurt by a fall of more than about 5 m', () => {
    for (const [height, hurts] of [[2, 0], [4.8, 0], [10, 1], [25, 2]] as const) {
      const { me, step } = alone([{ z: 0, hd: 2, y1: height }]);
      me.view.pose.y = height; me.cmd.moveY = 1; step(260);
      expect(me.view.pose.y).toBeCloseTo(0, 2);
      if (hurts === 0) expect(me.health).toBe(100); else if (hurts === 1) { expect(me.health).toBeLessThan(75); expect(me.health).toBeGreaterThan(30); } else expect(me.mode).toBe('out');
    }
  });

  it('cannot walk into a courtyard from any side', () => {
    const { m, step, log } = battle({ seed: 2 }), me = m.me, p = me.view.pose;
    for (const asset of ['LANDMARK_Mosque', 'LANDMARK_DargahPirZakri']) for (let k = 0; k < 16; k++) {
      const row = m.city.json.instances[asset]![0]!, a = (k / 16) * Math.PI * 2, d = asset === 'LANDMARK_Mosque' ? 45 : 75;
      m.body.place(me, row[0] - Math.sin(a) * d, 0, -row[1] - Math.cos(a) * d, a);
      if (m.closed(p.x, p.z, 1)) continue;
      me.cmd.yaw = a; me.cmd.moveY = 1; me.cmd.sprint = true;
      for (let i = 0; i < 60 * 20; i++) { if (i % 50 === 0) me.cmd.jump = true; step(); expect(m.closed(p.x, p.z)).toBe(false); }
    }
    expect(log.hints).toContain('closed_ground');
    const row = m.city.json.instances['LANDMARK_Mosque']![0]!;
    m.body.place(me, row[0], 0, -row[1], 0); me.cmd.moveY = 0; step(3);
    if (m.closed(row[0], -row[1])) expect(m.closed(p.x, p.z)).toBe(false);
  });
});

/** Everybody runs about, jumps, changes weapons, throws and shoots at somebody. */
function brawl(seed: number, keepAlive = false) {
  const rng = new Rng(seed);
  const think = (m: Match): void => {
    for (const f of m.fighters) {
      const c = f.cmd;
      if (keepAlive) f.health = 100;
      if ((m.tick + f.id * 7) % 40 === 0) { c.moveX = rng.range(-1, 1); c.moveY = rng.range(-0.3, 1); c.sprint = rng.chance(0.3); c.crouch = rng.chance(0.2); c.jump = rng.chance(0.3); c.ads = rng.chance(0.4); if (rng.chance(0.1)) c.slot = rng.int(5) as 0 | 1 | 2 | 3 | 4; if (rng.chance(0.1)) c.use = 'bandage'; }
      const foe = m.fighters[(f.id * 13) % 40]!.view.pose, p = f.view.pose;
      c.yaw = Math.atan2(foe.x - p.x, foe.z - p.z); c.pitch = rng.range(-0.05, 0.05); c.fire = keepAlive || m.tick % 90 < 60;
    }
  };
  const rig = battle({ seed, think }), { m } = rig, at = m.city.placePosition('station');
  for (const f of m.fighters) {
    const a = rng.next() * 6.28, d = 10 + rng.next() * 90, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d;
    m.collision.resolveCircle(x, z, 0, 0.4, 1.7, false, push);
    m.body.place(f, push.x, 0, push.z, 0);
    f.bag.add('pack3', 1); arm(f, (['smg', 'rifle', 'carbine'] as const)[f.id % 3]!, 400); f.bag.add('frag', 2); f.bag.add('smoke', 1); f.bag.add('bandage', 5);
  }
  return rig;
}

describe('the whole fight', () => {
  it('is the same for the same seed', () => {
    const run = (seed: number): string => {
      const { m, log, step } = brawl(seed);
      step(60 * 20);
      return JSON.stringify([m.fighters.map((f) => [f.view.pose, f.health, f.mode, f.damage, f.view.anim, f.bag.load, f.kills]), log.tracers.length, log.noises.length, m.rng.next()]);
    };
    const first = run(5);
    expect(run(5)).toBe(first); expect(run(6)).not.toBe(first);
  });

  it('keeps everybody finite, outside of walls and courtyards', () => {
    const { m, step } = brawl(9, true);
    step(60 * 30, () => {
      if (m.tick % 10) return;
      for (const f of m.fighters) {
        const p = f.view.pose;
        expect([p.x, p.y, p.z, p.yaw, p.pitch, f.speed, f.spread].every(Number.isFinite)).toBe(true);
        expect(m.closed(p.x, p.z)).toBe(false); expect(p.y).toBeGreaterThan(-0.01);
      }
    });
  });

  it('costs little: 40 fighters move and fire', () => {
    const { m, log, step } = brawl(4, true);
    for (const f of m.fighters) f.bag.slot = 0;
    step(240);
    const n = 1200, shots = log.tracers.length;
    let parts = 0, worst = 0;
    for (let i = 0; i < n; i++) {
      for (const f of m.fighters) { const g = f.bag.guns[0]; if (g) g.mag = 30; f.bag.slot = 0; }
      const t = performance.now(); step(); const ms = performance.now() - t;
      parts += ms; worst = Math.max(worst, ms);
    }
    console.info(`${m.alive()} alive, ${(parts / n).toFixed(3)} ms per step on average, ${worst.toFixed(1)} ms at worst, ${((log.tracers.length - shots) / (n * DT)).toFixed(0)} shots per second`);
    expect(parts / n).toBeLessThan(2.5);
  });
});
