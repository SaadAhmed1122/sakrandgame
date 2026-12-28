import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ECONOMY } from '../../src/data/balance';
import { AJRAK_PLACES, PHOTO_SPOTS } from '../../src/gameplay/content/collectibles';
import { ACTIVITIES } from '../../src/gameplay/content/activities';
import { Bot } from './bot';
import { makeSim, of, quiet, run } from './helpers';

const errors = vi.spyOn(console, 'error');
beforeEach(() => { errors.mockClear(); });
afterEach(() => { expect(errors).not.toHaveBeenCalled(); });

/** The bot plays every side job from its marker to the payment. */
test.each(ACTIVITIES.map((a) => a.id))('job %s can be finished', { timeout: 120_000 }, (id) => {
  // Traffic is random and the bot is no racing driver: about one race or cane load in four is lost or ends at the
  // police station (12 seeds each), so it may try three times.
  const won = play(id, 11) || play(id, 12) || play(id, 13);
  expect(won).toBe(true);
});

function play(id: string, seed: number): boolean {
  const rig = quiet(makeSim({ seed })), w = rig.sim.world;
  w.clock.advance(60); run(rig, 0.1);
  const m = rig.sim.view.markers.find((k) => k.id === `job_${id}`)!;
  w.player.teleport(m.x, m.z, 0, m.y);
  run(rig, 0.1);
  const bot = new Bot(rig), before = w.economy.money;
  rig.input.interact = true; rig.sim.step(rig.input);
  expect(w.activities.active?.id).toBe(id);
  for (let i = 0; i < 1200 * 60 && of(rig, 'activityFinished').length === 0 && w.activities.active; i++) bot.tick();
  const end = of(rig, 'activityFinished')[0], why = of(rig, 'toast').map((t) => t.text.en).slice(-2).join(' | ');
  process.stdout.write(`${id}: ${end ? `Rs ${end.reward}, score ${end.score.toFixed(1)}` : `not finished (${why})`} after ${(bot.ticks / 60).toFixed(0)} s, ${bot.driven.toFixed(0)} m\n`);
  if (!end || of(rig, 'busted').length) return false;
  expect(end.id, why).toBe(id);
  expect(end.reward).toBeGreaterThan(0);
  expect(w.economy.money).toBeGreaterThanOrEqual(before + end.reward);
  return true;
}

test('all ajrak bundles and photo spots can be collected once', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  for (const a of w.collectibles.ajraks) for (let k = 0; k < 2; k++) { w.player.teleport(a.x, a.z, 0, a.y); run(rig, 0.2); }
  expect(w.progress.get('ajraks')).toBe(AJRAK_PLACES.length);
  for (const id of PHOTO_SPOTS) {
    const s = w.places.stand(id), at = w.city.placePosition(id);
    w.player.teleport(s.x, s.z, 0, s.y);
    rig.input.camYaw = Math.atan2(at.x - s.x, at.z - s.z); run(rig, 0.1);
    rig.intents.emit('takePhoto', {}); rig.intents.emit('takePhoto', {});
  }
  expect(w.progress.get('photo_spots')).toBe(PHOTO_SPOTS.length);
  expect(w.progress.get('earned')).toBe(AJRAK_PLACES.length * ECONOMY.ajrak + PHOTO_SPOTS.length * ECONOMY.photoSpot);
});
