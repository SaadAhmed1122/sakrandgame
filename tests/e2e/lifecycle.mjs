// Plays the whole game cycle in headless Chrome: node tests/e2e/lifecycle.mjs [shots dir] [quality] [WxH] [touch]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const [out, q = 'medium', size = '1280x720', touch] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const server = await createServer({ server: { port: 5250, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 400)));
  const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms), state = () => ev(() => window.game.parts.state.state);
  const until = async (s, ms = 40000) => { try { await page.waitForFunction((x) => window.game.parts.state.state === x, s, { timeout: ms }); return true; } catch { return false; } };
  const shot = (n) => (out ? page.screenshot({ path: `${out}/${n}.png` }) : null);
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${q}`); await page.waitForFunction('window.game', null, { timeout: 60000 });
  await ev(async () => { const m = await import('/src/core/bus.ts'); window.intents = m.intents; window.failures = 0; m.events.on('missionFailed', () => window.failures++); });
  check('title', await until('MENU'));
  await ev(() => window.intents.emit('newGame', { difficulty: 'normal' })); check('new game', await until('PLAYING')); await wait(2500);

  await page.keyboard.press('Escape'); await wait(500); check('Esc pauses', (await state()) === 'PAUSED'); await shot('e1_pause');
  await page.keyboard.press('Escape'); await wait(500); check('Esc resumes', (await state()) === 'PLAYING');
  if ((await state()) === 'PAUSED') await ev(() => window.intents.emit('resume', {}));

  // every vehicle: enter with F, drive with W, leave with F
  const types = await ev(async () => [...(await import('/src/core/contracts.ts')).VEHICLE_IDS]);
  for (const type of types) {
    await ev((t) => {
      const g = window.game.sim.world, w = g.places.stand('bus_stop'), at = window.spot ??= (() => { const n = window.game.parts.roads.nearestOnRoad(w.x + 60, w.z + 60, 0); return { x: n.x, y: n.y, z: n.z, yaw: n.yaw }; })();
      g.dialogue.stop();
      for (const o of [...g.vehicles.view]) { const v = window.car && o.id === window.car.id ? null : g.vehicles.nearest(at.x, at.z, at.y, 30); if (v) g.vehicles.remove(v); }
      g.player.teleport(at.x - Math.cos(at.yaw) * 2.6, at.z + Math.sin(at.yaw) * 2.6, at.yaw, at.y);
      window.car = g.vehicles.spawn(t, at.x, at.y, at.z, at.yaw, 'parked');
    }, type);
    await wait(200); await page.keyboard.press('KeyF');
    let inside = true; try { await page.waitForFunction('window.game.sim.view.player.vehicleId !== null', null, { timeout: 6000 }); } catch { inside = false; }
    const from = await ev(() => ({ x: window.game.sim.view.player.pose.x, z: window.game.sim.view.player.pose.z }));
    await page.keyboard.down('KeyW'); await wait(2500); if (type === 'sedan' || type === 'motorbike') await shot(`e2_${type}`); await page.keyboard.up('KeyW');
    const d = await ev((f) => Math.hypot(window.game.sim.view.player.pose.x - f.x, window.game.sim.view.player.pose.z - f.z), from);
    await page.keyboard.down('Space'); await wait(1500); await page.keyboard.up('Space'); await page.keyboard.press('KeyF');
    let left = true; try { await page.waitForFunction('window.game.sim.view.player.vehicleId === null', null, { timeout: 6000 }); } catch { left = false; }
    check(`drive ${type}`, inside && d > 3 && left, `in ${inside}, moved ${d.toFixed(1)} m, out ${left}`);
    await ev(() => { const g = window.game.sim.world; g.wanted.clear(); g.vehicles.remove(window.car); });
    if ((await state()) !== 'PLAYING') break;
  }
  if ((await state()) === 'GAME_OVER') { await ev(() => window.intents.emit('restartCheckpoint', {})); await until('PLAYING'); }

  // save, change, load
  const snap = () => ev(() => { const v = window.game.sim.view; return { money: v.hud.money, x: +v.player.pose.x.toFixed(1), z: +v.player.pose.z.toFixed(1), mission: v.hud.mission?.objective.en ?? null }; });
  await ev(() => { window.game.sim.world.economy.earn(4321); }); await wait(200); const before = await snap();
  await ev(() => { window.intents.emit('pause', {}); window.intents.emit('saveGame', { slot: 1 }); window.intents.emit('quitToMenu', {}); }); check('quit to menu', await until('MENU'));
  await ev(() => window.intents.emit('continueGame', { slot: 1 })); check('load game', await until('PLAYING')); await wait(600); const after = await snap();
  check('save keeps money and mission', before.money === after.money && before.mission === after.mission, JSON.stringify({ before, after }));

  // fail and retry
  const active = await ev(() => window.game.sim.world.missions.active?.id ?? null);
  await ev(() => { window.game.sim.world.tasks.fail?.('time'); }); const over = await until('GAME_OVER', 5000); check('failing shows game over', over, `mission ${active}`); await wait(500); await shot('e3_over');
  await ev(() => window.intents.emit('restartCheckpoint', {})); check('retry', await until('PLAYING')); await wait(500);
  check('retry resumes the same mission', (await ev(() => window.game.sim.world.missions.active?.id ?? null)) === active && active !== null, String(active));
  await ev(() => window.intents.emit('abortMission', {})); await wait(700); check('giving up keeps playing', (await state()) === 'PLAYING' && (await ev(() => window.game.sim.world.missions.active === null)));

  // finale
  await ev(async () => { const m = await import('/src/core/bus.ts'); m.events.emit('missionCompleted', { id: 'c7_m3', title: { en: 'The Parade', ur: '' }, reward: 0 }); });
  check('finale shows victory', await until('VICTORY', 5000)); await wait(500); await shot('e4_victory');
  await ev(() => window.intents.emit('resume', {})); check('free roam after victory', await until('PLAYING', 5000));

  // restarts must not leak. Squares of houses and of simple forms come and go with the camera, so they are counted alone: one at the edge of the range may stay or not. How many squares of simple forms there are depends on where the camera was before, so `stray` counts those too far away or without an owner. Pieces of the map that are hidden are not in the scene, but in `all`.
  const mem = () => ev(() => { const i = window.game.parts.renderer.info.memory, s = new Set(), w = window.game.parts.world, tiles = w.houses.group.children.length + w.houses.distant.children.length, f = w.city.street, at = window.game.rig.camera.position, kept = f.list.filter((t) => t.mesh);
    const stray = f.group.children.length - kept.length + kept.filter((t) => Math.hypot(t.x - at.x, t.z - at.z) > f.range + 100 + f.o.tile * 0.71).length;
    w.scene.traverse((o) => { for (const p of o.all ?? [o]) if (p.geometry) s.add(p.geometry); }); return { stray, geometries: s.size - tiles - f.group.children.length, tiles, textures: i.textures, nodes: document.querySelectorAll('*').length }; });
  const cycle = async () => { await ev(() => { window.intents.emit('pause', {}); window.intents.emit('quitToMenu', {}); }); await until('MENU'); await ev(() => window.intents.emit('newGame', { difficulty: 'normal' })); await until('PLAYING'); await wait(3000); };
  await cycle(); const m1 = await mem(); for (let i = 0; i < 4; i++) await cycle(); const m2 = await mem();
  check('5 restarts do not leak', m1.stray === 0 && m2.stray === 0 && m2.geometries <= m1.geometries && m2.tiles <= m1.tiles + 2 && m2.textures <= m1.textures + 1 && m2.nodes < m1.nodes + 60, JSON.stringify({ m1, m2 }));
} catch (e) { check('test ran to the end', false, e.message.slice(0, 300)); }
finally { await browser.close(); await server.close(); }
check('no console errors', !errors.length, [...new Set(errors)].slice(0, 5).join(' | '));
process.exit(failed ? 1 : 0);
