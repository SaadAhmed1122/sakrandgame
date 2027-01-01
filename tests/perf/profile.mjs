// Measures the production build in the same situations every time. Build first, then:
//   node tests/perf/profile.mjs <low|medium|high> [--out=file.json] [--shots=folder] [--phone] [--scenes=bazaar,night] [--dist=folder of another build]
// The battle is measured only when asked for: --scenes=battle, or some of plane,chute,fight,last,first. Budgets are the same.
//   "first" prints the longest frame around the first sound, shot, explosion and smoke of a page.
// --phone: phone-sized screen and a processor slowed down four times. It is a stand-in, not a phone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core'; import { preview } from 'vite';
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}`))?.split('=')[1] ?? (process.argv.includes(`--${n}`) ? '1' : null);
const q = process.argv[2] ?? 'medium', phone = !!arg('phone'), shots = arg('shots'), only = arg('scenes')?.replace(/\bbattle\b/, 'plane,chute,fight,last').split(',');
// x, z in metres (north is minus), yaw, minutes of the day, weather, walk forward
const SCENES = {
  quiet: { x: 700, z: 900, yaw: 0, min: 660, weather: 'clear' },
  bazaar: { x: 22.6, z: -60, yaw: 3.14, min: 660, weather: 'clear' },
  bazaarWalk: { x: 22.6, z: -60, yaw: 3.14, min: 660, weather: 'clear', walk: true },
  station: { place: 'station', yaw: 1.2, min: 660, weather: 'clear' },
  rain: { place: 'station', yaw: 1.2, min: 660, weather: 'rain' },
  dust: { place: 'station', yaw: 1.2, min: 660, weather: 'dust' },
  night: { place: 'station', yaw: 1.2, min: 1320, weather: 'clear' },
  map: { place: 'station', yaw: 1.2, min: 660, weather: 'clear', key: 'm' },
};
const BATTLES = ['plane', 'chute', 'fight', 'last', 'first'];
for (const n of BATTLES) SCENES[n] = { battle: n };
/** Brings a new match to the moment that is measured. Runs in the page. Computer players think and fight as always, but nobody is hurt, so the picture stays full. */
const stage = async (kind) => {
  const g = window.game;
  if (g.parts.state.state === 'PLAYING') g.parts.state.go('PAUSED');
  await g.begin(null, 'normal');
  const m = g.sim.match, me = m.me, ahead = (n, until) => { for (let i = 0; i < n * 60 && !until?.(); i++) g.sim.step(g.parts.input.sample(g.rig.yaw, g.rig.pitch)); };
  if (kind === 'plane') { ahead(6); g.rig.pitch = -0.25; return; }
  m.combat.hurt = () => {};
  const road = m.roads.nearestOnRoad(22.6, -60, 0), push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
  /** Free places around a point, near ones first. */
  const spots = (x, z, from, to, n) => { const out = []; for (let r = from; r <= to && out.length < n; r += 2) for (let a = 0; a < 12 && out.length < n; a++) { const px = x + Math.sin(a * 0.524 + r) * r, pz = z + Math.cos(a * 0.524 + r) * r, y = m.city.groundHeight(px, pz); if (!m.closed(px, pz, 1) && !m.city.isWater(px, pz) && !m.collision.resolveCircle(px, pz, y, 0.5, 1.7, false, push) && out.every((o) => Math.hypot(o.x - px, o.z - pz) > 2)) out.push({ x: px, y, z: pz }); } return out; };
  const arm = (f) => { f.bag.add('rifle', 1); f.bag.add('ammo_heavy', 120); f.bag.add('helmet2', 1); f.bag.add('vest2', 1); f.bag.add('pack1', 1); f.cmd.slot = 0; f.health = 100; };
  if (kind === 'chute') { ahead(70); me.mode = 'chute'; me.grounded = false; Object.assign(me.view.pose, { x: road.x, y: 105, z: road.z, px: road.x, py: 105, pz: road.z }); g.rig.pitch = -0.6; g.rig.yaw = 3.14; return; }
  if (kind === 'first') { m.bots = { hear() {}, step() {} }; ahead(120, () => me.mode === 'ground'); m.body.place(me, road.x, m.city.groundHeight(road.x, road.z), road.z, road.yaw); g.rig.yaw = road.yaw; arm(me); return; }
  ahead(kind === 'last' ? 900 : 100, kind === 'last' ? () => m.zone.view.phase >= 6 && m.zone.view.shrinking : undefined);
  const at = kind === 'last' ? m.zone.view.blue : road, list = spots(at.x, at.z, 6, kind === 'last' ? 24 : 34, 10), others = m.fighters.filter((f) => f.bot);
  m.body.place(me, at.x, m.city.groundHeight(at.x, at.z), at.z, 0); arm(me);
  others.forEach((f, i) => { const p = list[i]; if (p) { m.body.place(f, p.x, p.y, p.z, 0); arm(f); } else if (kind === 'last') m.out(f, others[0], 'rifle', false); });
  const n = list[0] ?? at; g.rig.yaw = Math.atan2(n.x - at.x, n.z - at.z); g.rig.pitch = -0.08;
  // Shots, a cloud of smoke and an explosion belong to a fight.
  const nades = m.combat.grenades; g.parts.input.touch.fire = true; g.rig.pitch = 0.15; nades.throw(others[1], 'smoke'); nades.throw(others[2], 'smoke'); g.rig.pitch = -0.08;
  window.__boom = setInterval(() => { if (g.sim.match !== m) return clearInterval(window.__boom); if (g.parts.state.state === 'PLAYING') { nades.throw(others[3], 'frag'); g.parts.input.touch.fire = true; me.bag.add('ammo_heavy', 30); } }, 900);
};
/** Longest frame, and most work in one frame, in the 700 ms after each first time. */
const firsts = async (page) => {
  const longest = async (go) => { await page.waitForTimeout(700); await page.evaluate(() => { const m = window.__m; m.rows = []; m.last = 0; m.on = true; }); await go?.(); await page.waitForTimeout(700); return page.evaluate(() => { const m = window.__m; m.on = false; return `${Math.max(...m.rows.map((r) => r[0])).toFixed(0)} ms, work ${Math.max(...m.rows.map((r) => r[1] + r[2])).toFixed(1)} ms`; }); };
  const fire = (on) => page.evaluate((on) => { window.game.parts.input.touch.fire = on; }, on), toss = (kind) => () => page.evaluate((kind) => { const m = window.game.sim.match; m.combat.grenades.throw(m.me, kind); m.combat.grenades.thrown.at(-1).fuse = 0.1; }, kind);
  const res = { calm: await longest() };
  res.sound = await longest(() => page.keyboard.press('b'));
  res.shot = await longest(async () => { await fire(true); await page.waitForTimeout(120); await fire(false); }); res.shotAgain = await longest(async () => { await fire(true); await page.waitForTimeout(120); await fire(false); });
  for (const k of ['frag', 'smoke', 'stun']) res[k] = await longest(toss(k));
  res.fragAgain = await longest(toss('frag'));
  return res;
};
const server = await preview({ build: { outDir: arg('dist') ?? 'dist' }, preview: { port: 5410, strictPort: false }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--enable-precise-memory-info', '--enable-webgl-developer-extensions'] });
const page = await browser.newPage(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const cdp = await page.context().newCDPSession(page), errors = []; let bytes = 0;
await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.addInitScript(() => {
  Date.now = () => 1766900000000; // fixes the seed of the simulation
  const P = WebGL2RenderingContext.prototype, tex = new Map(), buf = new Map(), bound = {}, gpu = (window.__gpu = { tex, buf });
  // Bytes per pixel of every sized format the game can use; compressed formats are 4 x 4 blocks.
  const BPP = { [P.RGBA8]: 4, [P.SRGB8_ALPHA8]: 4, [P.RGBA16F]: 8, [P.RGBA32F]: 16, [P.DEPTH_COMPONENT16]: 2, [P.DEPTH_COMPONENT24]: 4, [P.DEPTH_COMPONENT32F]: 4, [P.R8]: 1, [P.RG8]: 2, [P.RGB565]: 2 };
  const size = (f, w, h) => (BPP[f] ? w * h * BPP[f] : Math.ceil(w / 4) * Math.ceil(h / 4) * (f === 0x83F0 || f === 0x83F1 || f === 0x8C4C || f === 0x8C4D || f === 0x9274 || f === 0x9275 || f === 0x9276 || f === 0x9277 ? 8 : 16));
  const wrap = (n, fn) => { const o = P[n]; P[n] = function (...a) { fn(this, a); return o.apply(this, a); }; };
  let unit = 0; wrap('activeTexture', (_, [u]) => { unit = u; }); wrap('bindTexture', (_, [t, x]) => { bound[unit + ':' + t] = x; });
  const put = (t, b) => { const x = bound[unit + ':' + (t >= 0x8515 && t <= 0x851A ? 0x8513 : t)]; if (x) tex.set(x, b); };
  const all = (l, f, w, h, d) => { let s = 0; for (let i = 0; i < l; i++) s += size(f, Math.max(1, w >> i), Math.max(1, h >> i)) * d; return s; };
  wrap('texStorage2D', (_, [t, l, f, w, h]) => put(t, all(l, f, w, h, 1))); wrap('texStorage3D', (_, [t, l, f, w, h, d]) => put(t, all(l, f, w, h, d)));
  wrap('deleteTexture', (_, [x]) => tex.delete(x));
  const bb = {}; wrap('bindBuffer', (_, [t, x]) => { bb[t] = x; }); wrap('bufferData', (_, [t, d]) => { if (bb[t]) buf.set(bb[t], typeof d === 'number' ? d : d?.byteLength ?? 0); }); wrap('deleteBuffer', (_, [x]) => buf.delete(x));
});
const t0 = performance.now();
await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${q}`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 90000 });
const menuMs = Math.round(performance.now() - t0), firstBytes = bytes;
await page.evaluate(() => { void window.game.begin(null); }); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 60000 });
const playMs = Math.round(performance.now() - t0);
await page.evaluate(() => {
  const g = window.game, r = g.parts.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), m = (window.__m = { rows: [], on: false, gpu: [], ext: !!ext });
  r.info.autoReset = false;
  g.scaler.sample = () => {}; // always full sharpness and full models, also when a low battery holds the browser at 30 frames
  const world = g.parts.world, wr = world.render.bind(world), pend = [];
  world.render = (...a) => {
    const query = ext && m.on ? gl.createQuery() : null; if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    wr(...a); if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(query); }
    while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const p = pend.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && m.on) m.gpu.push(gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(p); }
  };
  for (const [name, key] of [['step', 'sim'], ['render', 'draw']]) { const f = g[name].bind(g); g[name] = (...a) => { const t = performance.now(); if (name === 'render') r.info.reset(); f(...a); m[key] = (key === 'sim' ? m.sim ?? 0 : 0) + performance.now() - t;
    if (name === 'render') { const now = performance.now(), heap = performance.memory.usedJSHeapSize; if (m.on && m.last) m.rows.push([now - m.last, m.sim ?? 0, m.draw, r.info.render.calls, r.info.render.triangles, heap - m.heap]); m.last = now; m.heap = heap; m.sim = 0; } }; }
});
const out = { quality: q, phone, menuMs, playMs, firstMB: +(firstBytes / 1048576).toFixed(2), scenes: {} };
if (shots) mkdirSync(shots, { recursive: true });
for (const [name, s] of Object.entries(SCENES).filter(([n, s]) => (only ? only.includes(n) : !s.battle))) {
  if (s.battle) await page.evaluate(stage, s.battle); else
  await page.evaluate((s) => {
    const g = window.game, w = g.sim.world; w.dialogue.stop(); w.tasks.stop(); w.missions.active = null; w.missions.autoStart = 0;
    const v = w.clock.view; v.minutes = s.min; v.weather = s.weather; v.weatherBlend = 1; v.outage = false;
    const c = s.place ? w.city.placePosition(s.place) : s, at = w.places.free(c.x, c.z, 0); w.player.teleport(at.x, at.z, s.yaw, at.y); g.rig.snap(s.yaw);
  }, s);
  await page.waitForTimeout(2500);
  if (s.battle === 'first') { out.firsts = await firsts(page); continue; }
  if (s.key) await page.keyboard.press(s.key); if (s.walk) await page.keyboard.down('w');
  await page.waitForTimeout(700); await page.evaluate(() => { const m = window.__m; m.rows = []; m.gpu = []; m.last = 0; m.on = true; });
  await page.waitForTimeout(2800);
  const r = await page.evaluate(() => { const m = window.__m, g = window.game, sum = (x) => [...x.values()].reduce((a, b) => a + b, 0); m.on = false; return { rows: m.rows, gpu: m.gpu, state: g.parts.state.state, scale: g.scaler.current, tex: sum(window.__gpu.tex), buf: sum(window.__gpu.buf), programs: g.parts.renderer.info.programs.length, geometries: g.parts.renderer.info.memory.geometries, people: g.sim.view.npcs.length, vehicles: g.sim.view.vehicles.length, size: [g.parts.renderer.domElement.width, g.parts.renderer.domElement.height] }; });
  if (shots) await page.screenshot({ path: `${shots}/${q}_${name}.jpg`, type: 'jpeg', quality: 88 });
  if (s.walk) await page.keyboard.up('w'); if (s.key) await page.keyboard.press(s.key);
  const at = (a, p) => { const b = [...a].sort((x, y) => x - y); return +(b[Math.min(b.length - 1, Math.floor(b.length * p))] ?? NaN).toFixed(2); }, col = (i) => r.rows.map((x) => x[i]);
  out.scenes[name] = { frames: r.rows.length, frame50: at(col(0), 0.5), frame95: at(col(0), 0.95), sim50: at(col(1), 0.5), draw50: at(col(2), 0.5), draw95: at(col(2), 0.95), gpu50: at(r.gpu, 0.5), gpu95: at(r.gpu, 0.95), calls: at(col(3), 0.5), callsMax: at(col(3), 1), kTrisMax: Math.round(at(col(4), 1) / 1000), kTris: Math.round(at(col(4), 0.5) / 1000), allocKB: +(col(5).filter((x) => x > 0).reduce((a, b) => a + b, 0) / 1024 / Math.max(1, r.rows.length)).toFixed(1), texMB: +(r.tex / 1048576).toFixed(1), bufMB: +(r.buf / 1048576).toFixed(1), programs: r.programs, geometries: r.geometries, people: r.people, vehicles: r.vehicles, scale: r.scale, size: r.size.join('x'), state: r.state };
}
out.errors = [...new Set(errors)]; if (arg('out')) writeFileSync(arg('out'), JSON.stringify(out, null, 1));
console.log(`${q}${phone ? ' phone' : ''}: menu ${menuMs} ms, playing ${playMs} ms, ${out.firstMB} MB before the menu`); console.table(Object.fromEntries(Object.entries(out.scenes).map(([k, v]) => [k, { fr50: v.frame50, fr95: v.frame95, sim: v.sim50, draw: v.draw50, gpu: v.gpu50, gpu95: v.gpu95, calls: v.calls, most: v.callsMax, kTris: v.kTris, mostT: v.kTrisMax, KBfr: v.allocKB, texMB: v.texMB, bufMB: v.bufMB, ppl: v.people, car: v.vehicles, scale: v.scale, size: v.size }])));
if (out.firsts) console.log('first time, longest frame', out.firsts);
if (out.errors.length) console.log('ERRORS', out.errors); await browser.close(); process.exit(out.errors.length ? 1 : 0);
