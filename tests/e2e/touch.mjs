// Plays with real touch events only, on an emulated phone: node tests/e2e/touch.mjs [shots dir] [WxH]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const [out, size = '844x390'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const server = await createServer({ server: { port: 5280, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0; const errors = [];
const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
try {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  const fingers = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
  const down = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchStart'); }, move = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchMove'); };
  const up = async (id) => { fingers.delete(id); await send('touchEnd'); };
  const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const hit = async (sel) => { const p = await mid(sel); await down(9, ...p); await page.waitForTimeout(80); await up(9); };
  const S = () => page.evaluate(() => { const v = window.game.sim?.view; return { state: window.game.parts.state.state, x: v?.player.pose.x, z: v?.player.pose.z, yaw: window.game.rig.yaw, heading: v?.player.pose.yaw, car: v?.player.vehicleId ?? null, kmh: v?.hud.vehicle?.kmh ?? 0 }; });
  const until = (s) => page.waitForFunction((x) => window.game.parts.state.state === x, s, { timeout: 30000 }).then(() => true, () => false);
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=low`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 60000 }); await page.waitForTimeout(1000);
  const tapText = async (re) => { const b = await page.getByRole('button', { name: re }).first().boundingBox({ timeout: 4000 }); await down(9, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80); await up(9); await page.waitForTimeout(500); };
  await tapText(/new game/i); if (out) await page.screenshot({ path: `${out}/t0_new.png` }); await tapText(/start|begin|play/i); check('start a game by touch', await until('PLAYING')); await page.waitForTimeout(2500);
  let a = await S(); await down(1, 120, h - 110); await move(1, 120, h - 170); await page.waitForTimeout(1500); let b = await S();
  if (out) await page.screenshot({ path: `${out}/t1_walk.png` });
  check('stick walks', Math.hypot(b.x - a.x, b.z - a.z) > 1.5, `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m`);
  // second finger looks around while the first keeps walking
  a = await S(); await down(2, w * 0.6, h * 0.45); for (let i = 1; i <= 10; i++) { await move(2, w * 0.6 + i * 12, h * 0.45); await page.waitForTimeout(16); } await up(2); b = await S();
  check('second finger looks around', Math.abs(b.yaw - a.yaw) > 0.2, `${(b.yaw - a.yaw).toFixed(2)} rad`); await up(1); await page.waitForTimeout(700);
  a = await S(); await page.waitForTimeout(500); b = await S(); check('letting go stops', Math.hypot(b.x - a.x, b.z - a.z) < 0.3);
  await page.evaluate(() => { const g = window.game.sim.world, p = g.places.stand('bus_stop'), n = window.game.parts.roads.nearestOnRoad(p.x + 60, p.z + 60, 0); g.dialogue.stop(); let v; while ((v = g.vehicles.nearest(n.x, n.z, n.y, 30))) g.vehicles.remove(v); g.player.teleport(n.x - Math.cos(n.yaw) * 2, n.z + Math.sin(n.yaw) * 2, n.yaw, n.y); g.vehicles.spawn('sedan', n.x, n.y, n.z, n.yaw, 'parked'); });
  await page.waitForTimeout(600); await hit('.t-enter:visible, .prompt:visible'); await page.waitForTimeout(3500); b = await S(); check('enter a car by touch', b.car !== null); if (out) await page.screenshot({ path: `${out}/t2_car.png` });
  a = b; await down(1, ...(await mid('.t-gas'))); await page.waitForTimeout(1800); b = await S(); check('gas drives', b.kmh > 10, `${b.kmh.toFixed(0)} km/h`);
  const left = page.locator('.t-steer-left'), wheel = !(await left.isVisible()); a = await S();
  if (wheel) console.log('      steering: wheel'); await down(2, ...(await mid(wheel ? '.touch-left' : '.t-steer-left'))); await page.waitForTimeout(700); b = await S(); await up(2); if (out) await page.screenshot({ path: `${out}/t3_drive.png` });
  check('steer left while on the gas', b.heading - a.heading > 0.08, `${(b.heading - a.heading).toFixed(2)} rad`); await up(1);
  await down(1, ...(await mid('.t-brake'))); await page.waitForTimeout(1200); await up(1); b = await S(); check('brake slows', b.kmh < 25, `${b.kmh.toFixed(0)} km/h`);
  await hit('.t-m-pause'); await page.waitForTimeout(500); check('pause by touch', (await S()).state === 'PAUSED'); await page.waitForTimeout(400); await tapText(/resume/i); check('resume by touch', (await S()).state === 'PLAYING');
} catch (e) { check('test ran to the end', false, e.message.slice(0, 400)); } finally { await browser.close(); await server.close(); }
check('no console errors', !errors.length, [...new Set(errors)].slice(0, 4).join(' | ')); process.exit(bad ? 1 : 0);
