// Screenshots of the real game at the briefed places, with frame rate: node scripts/tools/showcase.mjs <outdir> [quality] [WxH]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const [out, q = 'high', size = '1600x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const server = await createServer({ server: { port: 5290, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
// name: [world x, z, look yaw, clock minutes, vehicle or null]
const only = process.argv[5]?.split(',');
const V = { spawn: null, station_road: [72, -120, 'road', 570], bazaar: [22, -190, 'road', 660], dargah: ['dargah', 40, 990, 0], highway: [-1640, -700, 'road', 1050, 'truck'], sugar_mill: ['sugar_mill', 72, 1020, 0.1], night_bazaar: [72, -120, 'road', 1260], acacia: [-1339, -88, 'road', 495, 'van'], night_drive: [-47.8, -100.4, 'road', 1290, 'sedan'] };
try {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); page.on('pageerror', (e) => console.log('[pageerror]', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${q}`); await page.waitForFunction('window.game', null, { timeout: 60000 });
  await page.evaluate(async () => { window.intents = (await import('/src/core/bus.ts')).intents; window.intents.emit('newGame', { difficulty: 'normal' }); }); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 }); await page.waitForTimeout(3500);
  for (const [name, v] of Object.entries(V)) {
    if (only && !only.includes(name)) continue;
    if (v) await page.evaluate((v) => {
      const g = window.game, W = g.sim.world, city = g.parts.city; if (W.missions.active) window.intents.emit('abortMission', {}); W.dialogue.stop(); W.wanted.clear(); if (W.player.vehicle) W.player.driving.leaveNow();
      let x, z, yaw, min, car;
      if (typeof v[0] === 'string') { const p = city.placePosition(v[0]), b = city.placeYaw(v[0]), a = b + v[3]; x = p.x + Math.sin(a) * v[1]; z = p.z + Math.cos(a) * v[1]; yaw = Math.atan2(p.x - x, p.z - z); min = v[2]; }
      else { const n = g.parts.roads.nearestOnRoad(v[0], v[1], 0); yaw = n.yaw; const off = v[4] ? 1.8 : 3.2; x = n.x + Math.cos(yaw) * off; z = n.z - Math.sin(yaw) * off; min = v[3]; car = v[4]; }
      W.clock.view.minutes = min; W.player.teleport(x, z, yaw, 0); if (car) { let o; while ((o = W.vehicles.nearest(x, z, 0, 9))) W.vehicles.remove(o); const c = W.vehicles.spawn(car, x, 0, z, yaw, 'parked'); W.player.driving.takeSeat(c); }
      g.rig.snap(yaw);
    }, v);
    await page.waitForTimeout(v ? 6500 : 100);
    const s = await page.evaluate(() => new Promise((ok) => { const t = [], g = window.game; let last = performance.now(); const f = () => { const n = performance.now(); t.push(n - last); last = n; if (t.length < 120) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const i = g.parts.renderer.info.render; ok({ fps: Math.round(1000 / (t.reduce((a, b) => a + b) / t.length)), p99ms: +t[118].toFixed(1), calls: i.calls, tris: i.triangles, cars: g.sim.view.vehicles.length, people: g.sim.view.npcs.length, min: Math.round(g.sim.view.clock.minutes) }); } }; requestAnimationFrame(f); }));
    await page.screenshot({ path: `${out}/${name}.png` }); console.log(name, JSON.stringify(s));
  }
} catch (e) { console.log('FAIL', e.message.slice(0, 400)); } finally { await browser.close(); await server.close(); } process.exit(0);
