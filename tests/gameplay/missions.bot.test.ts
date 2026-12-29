import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MISSIONS, SHOP_MISSIONS } from '../../src/data/missions';
import { Bot } from './bot';
import { makeSim, of } from './helpers';

/** Listener errors are only logged by the bus: any of them must fail the test. */
const errors = vi.spyOn(console, 'error');
beforeEach(() => { errors.mockClear(); });
afterEach(() => { expect(errors).not.toHaveBeenCalled(); });

const only = process.env['MISSION'], fixed = process.env['SEED'], ATTEMPTS = fixed === undefined ? 5 : 1;

function play(def: (typeof MISSIONS)[number], seed: number): { result: string; why: string; reward: number } {
  const rig = makeSim({ seed }), w = rig.sim.world, at = w.places.stand(def.place);
  // Setup only: earlier missions count as done and the player starts at the mission marker.
  for (const m of MISSIONS) { if (m === def || def.chapter > 7) break; w.missions.completed.add(m.id); }
  if (def.id !== 'c1_m1') { w.player.teleport(at.x, at.z, 0, at.y); rig.intents.emit('startMission', { id: def.id }); } else for (let i = 0; i < 120; i++) rig.sim.step(rig.input);
  expect(w.missions.active?.id).toBe(def.id);
  const bot = new Bot(rig), t0 = performance.now(), result = bot.finish(2400);
  const p = w.player.pos, o = w.tasks.objective;
  const why = `${result} at step ${w.tasks.index + 1}/${def.objectives.length} ${o?.type ?? ''} after ${Math.round(bot.ticks / 60)} s, player ${p.x.toFixed(0)},${p.z.toFixed(0)} mode ${w.player.mode}; ${of(rig, 'missionFailed').map((f) => f.reason.en).join()}`;
  process.stdout.write(`${def.id} seed ${seed} ${why} driven ${Math.round(bot.driven)} m, ${((performance.now() - t0) / bot.ticks).toFixed(3)} ms/step\n`);
  return { result, why, reward: of(rig, 'missionCompleted')[0]?.reward ?? 0 };
}

for (const def of [...MISSIONS, ...SHOP_MISSIONS]) {
  test.skipIf(only !== undefined && !def.id.startsWith(only))(`${def.id} ${def.title.en}`, { timeout: 240_000 }, () => {
    // Traffic and police can beat a careful driver, as they can a person, so losing is allowed. Getting stuck never is.
    // The chase in c6_m4 is lost about every second time, so five tries keep luck out of the result.
    const lost: string[] = [];
    for (let n = 0; n < ATTEMPTS; n++) {
      const r = play(def, Number(fixed ?? 11) + n);
      if (r.result === 'done') { expect(r.reward).toBeGreaterThanOrEqual(def.reward); return; }
      expect(r.result, r.why).toBe('failed');
      lost.push(r.why);
    }
    expect.fail(`lost ${ATTEMPTS} times: ${lost.join(' | ')}`);
  });
}
