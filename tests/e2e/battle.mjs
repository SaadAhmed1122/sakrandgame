// A battle from the title to the result and back to the story: node tests/e2e/battle.mjs [shots dir] [quality] [phone]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const [out, q = 'medium', phone] = process.argv.slice(2);
const server = await createServer({ server: { port: 5260, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let failed = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };
try {
  const page = await browser.newPage(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 400)));
  const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms), state = () => ev(() => window.game.parts.state.state);
  const until = async (f, ms = 40000, a) => { try { await page.waitForFunction(f, a, { timeout: ms }); return true; } catch { return false; } };
  const inState = (s, ms) => until((x) => window.game.parts.state.state === x, ms, s), shot = (n) => (out ? page.screenshot({ path: `${out}/${n}.png` }) : null);
  /** Runs the match ahead without drawing it. The player keeps the present aim. */
  const ahead = (seconds) => ev((s) => { const g = window.game, y = g.rig.yaw; let i = 0; for (; i < s * 60 && !g.sim.view.battle.result; i++) g.sim.step(g.parts.input.sample(y, g.rig.pitch)); return i / 60; }, seconds);
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${q}`); check('title', await until(() => window.game?.parts.state.state === 'MENU', 60000));
  await ev(async () => { window.intents = (await import('/src/core/bus.ts')).intents; window.saves = JSON.stringify(localStorage); });
  await ev(() => window.intents.emit('startBattle', { difficulty: 'normal' })); check('battle starts', await inState('PLAYING')); await wait(1500); await shot('b1_plane');
  const me = () => ev(() => { const v = window.game.sim.view, b = v.battle, p = v.player.pose; return { mode: b.me.mode, phase: b.phase, alt: b.me.altitude, x: p.x, y: p.y, z: p.z, anim: v.player.anim, gun: v.player.gun, alive: b.alive }; });
  check('everybody sits in the plane', (await me()).mode === 'plane' && (await me()).alive === 40);
  await until(() => window.game.sim.match.time > 9, 20000); await page.keyboard.press('Space'); await wait(1200); check('jumps out', (await me()).mode === 'fall', (await me()).mode); await shot('b2_fall');
  check('the parachute opens', await until(() => window.game.sim.view.battle.me.mode === 'chute', 20000)); await wait(1500); await shot('b3_chute');
  check('lands', await until(() => window.game.sim.view.battle.me.mode === 'ground', 60000), JSON.stringify(await me())); await wait(600); await shot('b4_ground');
  // From here on in the middle of an open road: a landing beside a wall says nothing about running or aiming.
  await ev(() => { const g = window.game, m = g.sim.match; for (let k = 0; k < 400; k++) { const n = g.parts.roads.nearestOnRoad(m.area.x + (k % 20) * 25 - 250, m.area.z + Math.floor(k / 20) * 25 - 250, 0);
    const free = (a) => m.collision.raycast(n.x, n.y + 1, n.z, Math.sin(n.yaw + a), 0, Math.cos(n.yaw + a), 40) >= (a ? 3 : 40); if (free(0) && free(1.57) && free(-1.57)) { m.body.place(m.me, n.x, n.y, n.z, n.yaw); g.rig.yaw = n.yaw; window.roadYaw = n.yaw; return; } } });
  await wait(200); const from = await me(); await page.keyboard.down('KeyW'); await wait(1500); await shot('b5_run'); await page.keyboard.up('KeyW'); const to = await me();
  check('runs', Math.hypot(to.x - from.x, to.z - from.z) > 2, Math.hypot(to.x - from.x, to.z - from.z).toFixed(1));
  await ev(() => { const m = window.game.sim.match, b = m.me.bag; b.add('rifle', 1); b.add('sniper', 1); b.add('scope4', 1); b.add('helmet2', 1); b.add('vest3', 1); b.add('pack2', 1); b.add('ammo_heavy', 90); b.add('ammo_long', 20); b.add('bandage', 5); b.add('frag', 2); });
  await page.keyboard.press('Digit1'); await wait(900); check('holds the rifle', (await me()).gun === 'rifle', (await me()).gun); await shot('b6_rifle');
  const target = await ev(() => { const g = window.game, m = g.sim.match, me = m.me.view.pose, f = m.fighters.find((o) => o !== m.me && o.mode !== 'out'); const best = window.roadYaw;
     m.body.place(f, me.x + Math.sin(best) * 12, me.y, me.z + Math.cos(best) * 12, best + Math.PI); f.bag.empty(); window.think = m.bots; m.bots = { hear: () => {}, step: () => { const c = f.cmd; c.moveX = c.moveY = 0; c.fire = c.sprint = c.jump = c.ads = false; } }; g.rig.yaw = best + Math.atan2(0.42, 12); g.rig.pitch = -0.02; window.target = f; return f.name; });
  await wait(250); await shot('b7_target');
  if (!phone) { await page.mouse.click(640, 360); await wait(300); const locked = await ev(() => document.pointerLockElement !== null); check('the mouse is caught', locked); await page.mouse.down({ button: 'right' }); await wait(500); await shot('b8_aim'); await page.mouse.down(); await wait(700); await shot('b9_fire'); await page.mouse.up(); await page.mouse.up({ button: 'right' }); check('hits what the crosshair shows', await ev(() => window.target.health < 100 || window.target.mode === 'out'), `${target}: ${await ev(() => window.target.health)}`); }
  if (!phone) { await page.mouse.down({ button: 'right' }); await wait(800); await shot('b10_scope'); check('looks through the scope', await ev(() => window.game.rig.camera.fov < 25), await ev(() => window.game.rig.camera.fov.toFixed(1))); await page.mouse.up({ button: 'right' }); await wait(300); }
  await page.keyboard.press('Tab'); await wait(600); await shot('b11_bag'); await page.keyboard.press('Tab'); await wait(400);
  await page.keyboard.press('Escape'); await wait(500); check('Esc pauses', (await state()) === 'PAUSED', await state()); await page.keyboard.press('Escape'); await wait(500); if ((await state()) === 'PAUSED') await ev(() => window.intents.emit('resume', {}));
  await ev(() => { if (window.think) window.game.sim.match.bots = window.think; });
  await ev(() => window.intents.emit('sendComms', { id: 'enemy' })); await wait(400); check('a message leaves a mark', await ev(() => window.game.sim.view.markers.length === 1)); await shot('b12_message');
  for (let i = 0; i < 20 && !(await ev(() => window.game.sim.view.battle.result !== null)); i++) await ahead(45);
  const r = await ev(() => window.game.sim.view.battle.result); check('the match has a result', r !== null, JSON.stringify(r)); await wait(2500); await shot('b13_result');
  check('no save was written', await ev(() => { const a = JSON.parse(window.saves), b = { ...localStorage }; return Object.keys(b).filter((k) => /save|slot/i.test(k)).every((k) => a[k] === b[k]); }));
  if ((await state()) === 'PLAYING') await ev(() => window.intents.emit('pause', {})); await ev(() => window.intents.emit('battleAgain', {})); check('plays again', await inState('PLAYING') && await until(() => window.game.sim.match?.time < 30, 5000)); await wait(600);
  await ev(() => window.intents.emit('pause', {})); await wait(300); await ev(() => window.intents.emit('quitToMenu', {})); check('back to the menu', await inState('MENU'));
  await ev(() => window.intents.emit('newGame', { difficulty: 'normal' })); check('the story still starts', await inState('PLAYING')); await wait(2500); await shot('b14_story');
  check('the story has its people, traffic and view', await ev(() => { const v = window.game.sim.view; return !v.battle && v.npcs.length > 5 && v.vehicles.length > 3 && window.game.rig.camera.fov > 50; }));
  check('no errors in the console', errors.length === 0, [...new Set(errors)].slice(0, 4).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
