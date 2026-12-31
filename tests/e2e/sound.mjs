// Checks that speech and music really produce sound, and takes pictures of the map and the new panels: node tests/e2e/sound.mjs [shots dir] [WxH] [touch]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const [out, size = '1440x810', touch] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const server = await createServer({ server: { port: 5290, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required', '--mute-audio'] });
let bad = 0; const errors = [], files = [];
const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
try {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: Boolean(touch), isMobile: Boolean(touch), deviceScaleFactor: touch ? 2 : 1 })).newPage();
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 200)); });
  page.on('response', (r) => { if (/assets\/(voice|music|sfx)/.test(r.url())) files.push(`${r.status()} ${r.url().split('assets/')[1]}`); });
  const shot = (n) => (out ? page.screenshot({ path: `${out}/${n}.png` }) : null), wait = (ms) => page.waitForTimeout(ms);
  const until = (s) => page.waitForFunction((x) => window.game.parts.state.state === x, s, { timeout: 40000 });
  /** Loudest level on one bus during the time given. */
  const level = (bus, ms = 1500) => page.evaluate(async ([bus, ms]) => {
    const g = window.game.audio.engine.graph, a = g.ctx.createAnalyser(), buf = new Float32Array(a.fftSize = 2048); g.buses[bus].connect(a);
    let top = 0; const end = performance.now() + ms;
    while (performance.now() < end && top < 0.02) { await new Promise((r) => setTimeout(r, 40)); a.getFloatTimeDomainData(buf); top = Math.max(top, Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length)); }
    g.buses[bus].disconnect(a); return top;
  }, [bus, ms]);
  const heard = async (name, bus, ms) => { const l = await level(bus, ms); check(name, l > 0.004, `level ${l.toFixed(4)}`); };
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=medium`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 60000 }); await wait(800);
  const click = async (re) => { await page.getByRole('button', { name: re }).first().click(); await wait(500); };
  await page.mouse.click(w - 5, h - 5); await wait(1500); await heard('music on the title', 'music', 3000);
  await click(/new game/i); await click(/start|begin|play/i); await until('PLAYING'); await wait(3200);
  await page.evaluate(() => { const g = window.game.sim.world; g.dialogue.stop(); g.clock.view.minutes = 600; });
  await wait(300);
  // A story line, spoken, moves on when the voice ends.
  await page.evaluate(() => { const g = window.game.sim.world; g.tasks.say(g.tasks.def?.intro ?? window.game.sim.world.missions.active.intro, () => { window.__done = true; }); });
  await wait(700); await heard('story line is spoken', 'voice', 2000); await shot('s1_story');
  const first = await page.evaluate(() => window.game.sim.world.dialogue.line?.voice); await page.waitForFunction((v) => window.game.sim.world.dialogue.line?.voice !== v, first, { timeout: 15000 }); check('next line follows by itself', true);
  await page.evaluate(() => { const g = window.game.sim.world; g.dialogue.stop(); g.tasks.stop(); g.missions.active = null; g.missions.autoStart = 0; g.missions.completed.add('c1_m1'); });
  // Someone in the street. A long jump refills the street and the person may be gone, so jump again until someone stands within reach.
  for (let i = 0; i < 8 && !(await page.evaluate(() => Boolean(window.game.sim.world.street.near))); i++) {
    await page.evaluate(() => { const g = window.game.sim.world, n = g.people.list.find((p) => (p.state === 'walk' || p.state === 'stand') && g.player && Math.abs(p.pose.x - g.player.pos.x) < 200); g.player.teleport(n.pose.x + 1.3, n.pose.z, 0, n.pose.y); }); await wait(250);
  }
  await page.evaluate(() => window.game.sim.world.street.start()); await wait(900); await heard('a passer-by talks', 'voice', 2500); await wait(700); await shot('s2_street');
  await page.evaluate(() => window.game.sim.world.dialogue.stop()); await heard('music while walking', 'music', 3000);
  // The phone.
  await page.evaluate(() => { window.game.sim.world.calls.wait = 0; }); await wait(900); check('the phone rings', await page.locator('.call').isVisible()); await shot('s3_call');
  if (touch) await page.locator('.call .btn').first().tap(); else await page.keyboard.press('q');
  await wait(900); await heard('the caller talks', 'voice', 2000);
  await page.evaluate(() => { const g = window.game.sim.world; g.dialogue.stop(); g.tasks.stop(); g.activities.active = null; });
  // The car radio, all stations.
  await page.evaluate(() => { const g = window.game.sim.world, p = g.places.stand('bus_stop'), n = g.roads.nearestOnRoad(p.x + 60, p.z + 60, 0); let v; while ((v = g.vehicles.nearest(n.x, n.z, n.y, 30))) g.vehicles.remove(v); g.player.teleport(n.x, n.z, n.yaw, n.y); g.player.driving.takeSeat(g.vehicles.spawn('sedan', n.x, n.y, n.z, n.yaw, 'parked')); });
  for (const s of [1, 2, 3, 4]) { await page.evaluate((s) => { window.game.sim.world.player.driving.radio = s; }, s); await wait(1300); await heard(`radio ${s}`, 'radio', 2500); console.log('     ', await page.locator('.station').innerText()); }
  const song = () => page.locator('.song').innerText(); await page.evaluate(() => { window.game.sim.world.player.driving.radio = 1; }); await wait(800);
  const before = await song(); if (touch) await page.locator('.radio').tap(); else await page.keyboard.press('n'); await wait(1200); check('next song', (await song()) !== before, `${before} -> ${await song()}`);
  // Engines, hooves, steps, horns and the sounds of the town.
  await page.evaluate(() => { window.game.sim.world.player.driving.radio = 0; });
  for (const type of ['motorbike', 'chingchi', 'rickshaw', 'sedan', 'hatchback', 'loader', 'truck', 'bus', 'tractor_trolley', 'donkey_cart']) {
    await page.evaluate((type) => { const g = window.game.sim.world, p = g.player.pos, n = g.roads.nearestOnRoad(p.x, p.z, 0); g.player.driving.leaveNow(); for (const v of [...g.vehicles.list]) g.vehicles.remove(v); g.player.driving.takeSeat(g.vehicles.spawn(type, n.x, n.y, n.z, n.yaw, 'owned')); }, type);
    await page.keyboard.down('w'); await wait(900); await heard(`${type} under way`, 'sfx', 2500); await page.keyboard.up('w');
  }
  await page.evaluate(() => { const g = window.game.sim.world; g.player.driving.leaveNow(); for (const v of [...g.vehicles.list]) g.vehicles.remove(v); }); await wait(600);
  await page.keyboard.down('w'); await heard('footsteps', 'sfx', 2500); await page.keyboard.up('w'); await wait(500);
  const horn = (type, id) => page.evaluate(async ([type, id]) => { const { events } = await import('/src/core/bus.ts'), e = window.game.audio.engine.ear; events.emit('horn', { x: e.x + 4, z: e.z, type, id }); }, [type, id]);
  for (const [type, id] of [['truck', 1], ['truck', 2], ['bus', 3], ['rickshaw', 4], ['van', 5], ['donkey_cart', 6]]) { await horn(type, id); await wait(700); await horn(type, id); await heard(`horn of a ${type} (${id})`, 'sfx', 900); await wait(500); }
  await page.evaluate(() => { const g = window.game.sim.world, a = g.places.stand('shahi_bazaar'); g.clock.view.minutes = 660; g.player.teleport(a.x, a.z, 0, a.y); }); await wait(2500); await heard('the bazaar', 'ambient', 2000);
  // The rest of the test drives a car on a street.
  await page.evaluate(() => { const g = window.game.sim.world, p = g.places.stand('bus_stop'), n = g.roads.nearestOnRoad(p.x + 60, p.z + 60, 0); let v; while ((v = g.vehicles.nearest(n.x, n.z, n.y, 30))) g.vehicles.remove(v); g.player.teleport(n.x, n.z, n.yaw, n.y); g.player.driving.takeSeat(g.vehicles.spawn('sedan', n.x, n.y, n.z, n.yaw, 'owned')); g.player.driving.radio = 1; }); await wait(800);
  // The map.
  if (touch) await page.locator('.minimap').tap(); else await page.keyboard.press('m'); await wait(1500); check('the map opens', await page.locator('.map-canvas').isVisible()); await shot('m1_map');
  await page.locator('.map-search').fill('darg'); await wait(300); check('search finds one place', (await page.locator('.place').count()) === 1); await page.locator('.place').first().click(); await wait(1600); await shot('m2_place');
  await page.locator('.map-card .btn').first().click(); await wait(500); check('directions draw a route', await page.evaluate(() => window.game.sim.view.hud.route.length > 5), await page.locator('.map-card p').innerText());
  await page.locator('.map-search').fill(''); for (let i = 0; i < 4; i++) { await page.locator('.map-tools .btn').nth(1).click(); await wait(250); } await wait(900); await shot('m3_route');
  await page.locator('.map-tools .btn').nth(2).click(); for (let i = 0; i < 4; i++) { await page.locator('.map-tools .btn').first().click(); await wait(250); } await wait(1200); await shot('m4_close');
  if (touch) await page.locator('.btn-back').tap(); else await page.keyboard.press('Escape'); await wait(700); if ((await page.evaluate(() => window.game.parts.state.state)) !== 'PLAYING') { await page.keyboard.press('Escape'); await wait(700); }
  await until('PLAYING'); await wait(800); check('directions while driving', await page.locator('.nav').isVisible(), (await page.locator('.nav').innerText().catch(() => '')).replace(/\n/g, ' / ')); await shot('m5_nav');
  if (touch) { await page.evaluate(async () => { const { events } = await import('/src/core/bus.ts'), t = (en) => ({ en, ur: en, sd: en }); events.emit('call', { id: 'x', name: t('Bilawal'), text: t('Fares at the bus stop'), seconds: 9 }); }); await wait(400); await shot('m5_touch'); await page.locator('.call .btn').last().tap(); }
  await page.evaluate(() => { window.game.audio.engine.voices.stop(); }); await wait(200); await page.evaluate(async () => { const { events } = await import('/src/core/bus.ts'); events.emit('guide', { id: 'ahead_left' }); }); await wait(300); await heard('the guide speaks', 'voice', 1500);
  await page.evaluate(() => { window.game.sim.world.clock.view.minutes = 1320; }); await wait(2500); await shot('m6_night'); if (touch) await page.locator('.minimap').tap(); else await page.keyboard.press('m'); await wait(1500); await shot('m7_night_map');
} catch (e) { check('test ran to the end', false, e.message.slice(0, 500)); if (out) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: `${out}/failed.png` }).catch(() => 0); } finally { await browser.close(); await server.close(); }
check('no missing files', !files.some((f) => !/^20[06]/.test(f)), `${files.length} requests`); check('no console errors', !errors.length, [...new Set(errors)].slice(0, 5).join(' | ')); process.exit(bad ? 1 : 0);
