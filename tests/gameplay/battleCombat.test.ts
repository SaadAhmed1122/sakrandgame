import { describe, expect, it } from 'vitest';
import { GUN_IDS, type GunId } from '../../src/core/battle';
import { GUN_AMMO } from '../../src/data/lootTable';
import { ARMOUR, THROWS, WEAPONS } from '../../src/data/weapons';
import { aimAt, battle, DT, duel, FAR } from './battleRig';

const secondsToKill = (gun: GunId, metres: number, armour: 0 | 1 | 2 | 3, up = 1.15, seed = 3): number => {
  const { m, me, foe, step } = duel(metres, gun, [], seed);
  if (armour) { foe.bag.add(`vest${armour}`, 1); foe.bag.add(`helmet${armour}`, 1); }
  me.cmd.ads = true;
  step(30, () => aimAt(me, foe, up));
  const t0 = m.time;
  for (let i = 0; i < 900 && foe.mode !== 'out'; i++) {
    aimAt(me, foe, up);
    // Holds against the kick, as a good player does.
    me.cmd.yaw -= me.kickYaw; me.cmd.pitch -= me.kickPitch;
    me.cmd.fire = WEAPONS[gun].modes[0] === 'auto' || i % 2 === 0;
    step();
  }
  return foe.mode === 'out' ? m.time - t0 : Infinity;
};

describe('numbers', () => {
  it('use the rounds of the loot table and sane values', () => {
    for (const id of GUN_IDS) {
      const w = WEAPONS[id];
      expect(w.ammo).toBe(GUN_AMMO[id]);
      expect(w.speed >= 250 && w.speed <= 800 && w.bigMag > w.mag && w.ads < w.hip && w.kicks.length >= 3, id).toBe(true);
    }
    expect(ARMOUR.share).toEqual([0, 0.3, 0.4, 0.55]);
  });

  it('time to kill: every gun has its place, armour helps', () => {
    const rows: string[] = [];
    for (const gun of GUN_IDS) {
      const near = gun === 'shotgun' ? 6 : 20, t = ([0, 1, 2, 3] as const).map((a) => secondsToKill(gun, near, a)), head = secondsToKill(gun, near, 0, 1.6);
      rows.push(`${gun} at ${near} m: ${t.map((s) => s.toFixed(2)).join(' / ')}  head ${head.toFixed(2)}`);
      for (let a = 1; a < 4; a++) expect(t[a]!, gun).toBeGreaterThanOrEqual(t[a - 1]! - 1e-9);
      expect(t[3]!, gun).toBeLessThan(6);
      if (gun !== 'shotgun') expect(head, gun).toBeLessThanOrEqual(t[0]!);
    }
    console.info(rows.join('\n'));
  });
});

describe('bullets', () => {
  it.each([10, 50, 150])('hit where the crosshair is at %i m', (metres) => {
    for (const gun of ['rifle', 'carbine', 'sniper'] as const) {
      let hits = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const { me, foe, step } = duel(metres, gun, [], seed);
        me.cmd.ads = true; aimAt(me, foe, 1.1);
        step(40);
        me.cmd.fire = true; step(); me.cmd.fire = false; step(30);
        if (foe.health < 100) hits++;
      }
      expect(hits, `${gun} at ${metres} m`).toBeGreaterThanOrEqual(11);
    }
  });

  it('take time and fall', () => {
    const { m, me, foe, log, step } = duel(300, 'sniper');
    me.cmd.ads = true; aimAt(me, foe, 0.75); step(40);
    me.cmd.fire = true;
    const t0 = m.time;
    step(); me.cmd.fire = false;
    while (foe.health === 100 && m.time < t0 + 2) step();
    expect(m.time - t0).toBeCloseTo(300 / 800, 1);
    // Set for 150 m: at 300 m it strikes a third of a metre lower than the crosshair.
    const t = log.tracers[0]!, y = t.from.y + (t.to.y - t.from.y);
    expect(y).toBeGreaterThan(0.25); expect(y).toBeLessThan(0.6);
  });

  it('stop at walls, and a wall in front of the muzzle takes the shot', () => {
    const { me, foe, log, step } = duel(20, 'rifle', [{ z: 10 }]);
    aimAt(me, foe, 1.1); me.cmd.fire = true; step(60);
    expect(foe.health).toBe(100);
    expect(log.noises.some((n) => n.kind === 'impact')).toBe(true);
    const near = duel(6, 'sniper', [{ z: 0.62 }]);
    aimAt(near.me, near.foe, 1.1); near.me.cmd.fire = true; near.step(30);
    expect(near.foe.health).toBe(100);
    expect(near.log.tracers.every((t) => t.to.z < FAR.z + 0.6)).toBe(true);
  });

  it('fly over low cover to the head but not through it, and over somebody who crouches behind it', () => {
    const wall = [{ z: 19, y1: 1.2 }];
    const chest = duel(20, 'rifle', wall); chest.me.cmd.ads = true; aimAt(chest.me, chest.foe, 0.8); chest.step(30); chest.me.cmd.fire = true; chest.step(2); chest.me.cmd.fire = false; chest.step(20);
    expect(chest.foe.health).toBe(100);
    const head = duel(20, 'rifle', wall); head.me.cmd.ads = true; aimAt(head.me, head.foe, 1.6); head.step(30); head.me.cmd.fire = true; head.step(1); head.me.cmd.fire = false; head.step(20);
    expect(head.foe.health).toBeLessThan(40); expect(head.log.markers[0]).toMatchObject({ head: true });
    const low = duel(20, 'rifle', wall); low.foe.cmd.crouch = true; low.me.cmd.ads = true; aimAt(low.me, low.foe, 1.6); low.step(30); low.me.cmd.fire = true; low.step(1); low.me.cmd.fire = false; low.step(20);
    expect(low.foe.health).toBe(100);
  });

  it('stop at the edge of a courtyard, and nobody fires inside', () => {
    const { m, step, log } = battle({ boxes: [] }), me = m.me, foe = m.fighters[1]!, json = m.city.json.instances['LANDMARK_Mosque']![0]!, x = json[0], z = -json[1];
    let tried = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), from = { x: x - dx * 60, z: z - dz * 60 }, to = { x: x + dx * 60, z: z + dz * 60 };
      if (m.closed(from.x, from.z, 1) || m.closed(to.x, to.z, 1) || m.closedAlong(from.x, from.z, dx, dz, 120) >= 120) continue;
      tried++;
      m.body.place(me, from.x, 0, from.z, a); m.body.place(foe, to.x, 0, to.z, a);
      if (!me.bag.guns[0]) { me.bag.add('rifle', 1); me.bag.add('ammo_heavy', 100); me.bag.slot = 0; }
      me.cmd.ads = true; aimAt(me, foe, 1.1); step(40); me.cmd.fire = true; step(20); me.cmd.fire = false; step(20);
      expect(foe.health).toBe(100);
    }
    expect(tried).toBeGreaterThan(3); expect(log.tracers.length).toBeGreaterThan(10);
    for (const t of log.tracers) expect(m.closed(t.to.x, t.to.z, -0.1)).toBe(false);
    const n = log.tracers.length;
    m.body.place(me, x, 0, z, 0);
    m.combat.act(me, DT); me.cmd.fire = true; m.combat.act(me, DT);
    expect(log.tracers.length).toBe(n);
  });

  it('cannot hit or be fired by somebody who has not landed', () => {
    const { me, foe, log, step } = duel(10, 'rifle');
    foe.mode = 'chute'; foe.view.pose.y = 300;
    aimAt(me, foe, 1); me.cmd.fire = true; step(30);
    expect(foe.health).toBe(100);
    const shots = log.tracers.length;
    me.mode = 'chute'; me.view.pose.y = 300; step(30);
    expect(log.tracers.length).toBe(shots);
  });
});

describe('guns', () => {
  it('spread eight pellets, and only close up all of them hurt', () => {
    const hurtAt = (metres: number): number => { const { me, foe, log, step } = duel(metres, 'shotgun'); me.cmd.ads = true; aimAt(me, foe, 1); step(30); me.cmd.fire = true; step(); me.cmd.fire = false; step(20); expect(log.tracers).toHaveLength(8); expect(log.markers.length).toBeLessThanOrEqual(1); return 100 - foe.health; };
    const near = hurtAt(3), far = hurtAt(30);
    expect(near).toBeGreaterThan(95); expect(far).toBeLessThan(25);
  });

  it('kick upwards and come back to zero', () => {
    const { me, step } = duel(50, 'rifle');
    me.cmd.ads = me.cmd.fire = true; step(60);
    expect(me.kickPitch).toBeGreaterThan(0.02); expect(me.kickPitch).toBeLessThan(0.25);
    me.cmd.fire = false; step(150);
    expect(me.kickPitch).toBe(0); expect(me.kickYaw).toBe(0);
  });

  it('keep their rate and the rules of their modes', () => {
    const { me, log, step } = duel(50, 'smg');
    me.cmd.fire = true; step(120);
    expect(log.tracers.length).toBeGreaterThanOrEqual(24); expect(log.tracers.length).toBeLessThanOrEqual(26);
    me.cmd.fire = false; me.cmd.nextMode = true; step(10);
    let n = log.tracers.length;
    me.cmd.fire = true; step(3); me.cmd.fire = false; step(40);
    expect(log.tracers.length - n).toBe(3);
    me.cmd.nextMode = true; step(); n = log.tracers.length;
    me.cmd.fire = true; step(40);
    expect(log.tracers.length - n).toBe(1);
  });

  it('count every round when reloading', () => {
    const { me, log, step } = duel(50, 'rifle'), gun = me.bag.guns[0]!, rounds = (): number => gun.mag + me.bag.count('ammo_heavy');
    expect(rounds()).toBe(90);
    me.cmd.fire = true; step(60); me.cmd.fire = false;
    const left = rounds(), shots = log.tracers.length;
    expect(left).toBe(90 - shots);
    me.cmd.reload = true; step(); expect(me.reloading).toBeGreaterThan(0);
    step(170);
    expect(me.reloading).toBe(0); expect(gun.mag).toBe(30); expect(rounds()).toBe(left);
    me.bag.add('magazine', 1); me.cmd.reload = true; step(170);
    expect(gun.mag).toBe(40); expect(rounds()).toBe(left);
    me.cmd.fire = true; step(60 * 30);
    expect(rounds()).toBe(0); expect(log.tracers).toHaveLength(90);
    me.cmd.fire = false; step(); me.cmd.fire = true; step();
    expect(log.hints).toContain('no_ammo'); expect(log.noises.some((e) => e.kind === 'dry')).toBe(true);
  });

  it('are quiet with the muzzle attachment', () => {
    const { me, log, step } = duel(50, 'rifle');
    me.cmd.fire = true; step(2); me.bag.add('muzzle', 1); step(20);
    const shots = log.noises.filter((n) => n.kind === 'shot');
    expect(shots[0]).toMatchObject({ reach: 600, muffled: false, gun: 'rifle', by: me.id }); expect(shots.at(-1)).toMatchObject({ reach: 120, muffled: true });
  });
});

describe('everything else that hurts or heals', () => {
  it('the bat strikes in front only', () => {
    const { me, foe, step } = duel(1.4, 'pistol');
    me.cmd.slot = 3; me.cmd.yaw = Math.PI; step(30);
    me.cmd.fire = true; step(20); me.cmd.fire = false; step(40);
    expect(foe.health).toBe(100);
    me.cmd.yaw = 0; me.cmd.fire = true; step(3); expect(me.view.anim).toBe('swing'); step(17);
    expect(foe.health).toBe(55);
  });

  it('a grenade explodes, spares those behind a wall, and hurts the thrower too', () => {
    const { m, me, foe, log, step } = duel(17, 'pistol', [{ z: 21, hw: 8 }]), hidden = m.fighters[2]!;
    m.body.place(hidden, FAR.x, 0, FAR.z + 23, 0);
    me.bag.add('frag', 2); me.cmd.slot = 4; step(30);
    me.cmd.pitch = 0; me.cmd.fire = true; step(10); me.cmd.fire = false; step(30);
    expect(m.combat.thrown).toHaveLength(1); expect(me.bag.count('frag')).toBe(1);
    step(200);
    expect(log.bursts).toEqual(['frag']); expect(foe.health).toBeLessThan(100); expect(hidden.health).toBe(100);
    me.cmd.pitch = -1.3; me.cmd.ads = true; step(60); me.cmd.fire = true; step(3); me.cmd.fire = false; step(260);
    expect(me.mode).toBe('out');
  });

  it('smoke hides and clears', () => {
    const { m, me, step } = duel(30, 'pistol'), seen = (): boolean => !m.combat.hidden(FAR.x, 1.5, FAR.z, FAR.x, 1.5, FAR.z + 60);
    me.bag.add('smoke', 1); me.cmd.slot = 4; step(30); me.cmd.fire = true; step(3); me.cmd.fire = false; step(60);
    expect(seen()).toBe(true); step(60 * 5); expect(seen()).toBe(false);
    expect(m.combat.hidden(FAR.x, 1.5, FAR.z, FAR.x + 30, 1.5, FAR.z)).toBe(false);
    step(60 * 25); expect(seen()).toBe(true); expect(m.combat.clouds).toHaveLength(0);
  });

  it('a stun grenade makes dizzy for a while', () => {
    const { me, foe, step } = duel(17, 'pistol');
    me.bag.add('stun', 1); me.cmd.slot = 4; step(30); me.cmd.fire = true; step(3); me.cmd.fire = false; step(30 + THROWS.stun.fuse * 60);
    expect(foe.stunned).toBeGreaterThan(1); step(320); expect(foe.stunned).toBe(0);
  });

  it('healing takes its time and is broken off by a hit, a shot or running', () => {
    const { m, me, foe, step } = duel(10, 'pistol');
    m.combat.hurt(me, 60, 'fall', null); me.bag.add('first_aid', 2); me.bag.add('chai', 1);
    for (const stop of [() => m.combat.hurt(me, 5, 'melee', foe), () => { me.cmd.fire = true; }, () => { me.cmd.sprint = true; me.cmd.moveY = 1; }]) {
      me.cmd.use = 'first_aid'; step(60); expect(me.using?.done).toBeCloseTo(0.2, 1); expect(me.view.anim).toBe('heal'); expect(me.view.gun).toBeNull();
      stop(); step(); expect(me.using).toBeNull(); me.cmd.fire = me.cmd.sprint = false; me.cmd.moveY = 0; step(40);
    }
    expect(me.bag.count('first_aid')).toBe(2);
    me.cmd.use = 'first_aid'; step(305); expect(me.health).toBe(75); expect(me.bag.count('first_aid')).toBe(1);
    me.cmd.use = 'chai'; step(280); expect(me.boost).toBeGreaterThan(55); step(60 * 60); expect(me.health).toBeGreaterThan(85);
  });

  it('armour takes its share, wears out and tells the player', () => {
    const { m, me, foe, log, step } = duel(10, 'pistol');
    me.bag.add('vest2', 1); m.combat.hurt(me, 50, 'rifle', foe, false, foe.view.pose); step();
    expect(me.health).toBe(70); expect(me.bag.vest!.left).toBeCloseTo(1 - 20 / 150);
    expect(log.hurts[0]).toMatchObject({ damage: 30, cause: 'rifle' }); expect(log.hurts[0]!.yaw).toBeCloseTo(0);
    m.combat.hurt(foe, 200, 'rifle', me, true); step();
    expect(log.markers[0]).toMatchObject({ damage: 100, head: true, out: true }); expect(me.kills).toBe(1); expect(me.headshots).toBe(1); expect(me.damage).toBe(100);
    expect(foe.view.anim).toBe('out'); step(160); expect(foe.view.visible).toBe(false);
  });
});
