// Measures the production build in the same situations every time. Build first, then:
//   node tests/perf/profile.mjs <low|medium|high> [--out=file.json] [--shots=folder] [--phone] [--scenes=bazaar,night]
// --phone: phone-sized screen and a processor slowed down four times. It is a stand-in, not a phone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core'; import { preview } from 'vite';
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}`))?.split('=')[1] ?? (process.argv.includes(`--${n}`) ? '1' : null);
const q = process.argv[2] ?? 'medium', phone = !!arg('phone'), shots = arg('shots'), only = arg('scenes')?.split(',');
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
const server = await preview({ preview: { port: 5410, strictPort: false }, logLevel: 'error' });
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
for (const [name, s] of Object.entries(SCENES).filter(([n]) => !only || only.includes(n))) {
  await page.evaluate((s) => {
    const g = window.game, w = g.sim.world; w.dialogue.stop(); w.tasks.stop(); w.missions.active = null; w.missions.autoStart = 0;
    const v = w.clock.view; v.minutes = s.min; v.weather = s.weather; v.weatherBlend = 1; v.outage = false;
    const c = s.place ? w.city.placePosition(s.place) : s, at = w.places.free(c.x, c.z, 0); w.player.teleport(at.x, at.z, s.yaw, at.y); g.rig.snap(s.yaw);
  }, s);
  await page.waitForTimeout(2500);
  if (s.key) await page.keyboard.press(s.key); if (s.walk) await page.keyboard.down('w');
  await page.waitForTimeout(700); await page.evaluate(() => { const m = window.__m; m.rows = []; m.gpu = []; m.last = 0; m.on = true; });
  await page.waitForTimeout(2800);
  const r = await page.evaluate(() => { const m = window.__m, g = window.game, sum = (x) => [...x.values()].reduce((a, b) => a + b, 0); m.on = false; return { rows: m.rows, gpu: m.gpu, state: g.parts.state.state, scale: g.scaler.current, tex: sum(window.__gpu.tex), buf: sum(window.__gpu.buf), programs: g.parts.renderer.info.programs.length, geometries: g.parts.renderer.info.memory.geometries, people: g.sim.view.npcs.length, vehicles: g.sim.view.vehicles.length, size: [g.parts.renderer.domElement.width, g.parts.renderer.domElement.height] }; });
  if (shots) await page.screenshot({ path: `${shots}/${q}_${name}.jpg`, type: 'jpeg', quality: 88 });
  if (s.walk) await page.keyboard.up('w'); if (s.key) await page.keyboard.press(s.key);
  const at = (a, p) => { const b = [...a].sort((x, y) => x - y); return +(b[Math.min(b.length - 1, Math.floor(b.length * p))] ?? NaN).toFixed(2); }, col = (i) => r.rows.map((x) => x[i]);
  out.scenes[name] = { frames: r.rows.length, frame50: at(col(0), 0.5), frame95: at(col(0), 0.95), sim50: at(col(1), 0.5), draw50: at(col(2), 0.5), draw95: at(col(2), 0.95), gpu50: at(r.gpu, 0.5), gpu95: at(r.gpu, 0.95), calls: at(col(3), 0.5), kTris: Math.round(at(col(4), 0.5) / 1000), allocKB: +(col(5).filter((x) => x > 0).reduce((a, b) => a + b, 0) / 1024 / Math.max(1, r.rows.length)).toFixed(1), texMB: +(r.tex / 1048576).toFixed(1), bufMB: +(r.buf / 1048576).toFixed(1), programs: r.programs, geometries: r.geometries, people: r.people, vehicles: r.vehicles, scale: r.scale, size: r.size.join('x'), state: r.state };
}
out.errors = [...new Set(errors)]; if (arg('out')) writeFileSync(arg('out'), JSON.stringify(out, null, 1));
console.log(`${q}${phone ? ' phone' : ''}: menu ${menuMs} ms, playing ${playMs} ms, ${out.firstMB} MB before the menu`); console.table(Object.fromEntries(Object.entries(out.scenes).map(([k, v]) => [k, { fr50: v.frame50, fr95: v.frame95, sim: v.sim50, draw: v.draw50, gpu: v.gpu50, gpu95: v.gpu95, calls: v.calls, kTris: v.kTris, KBfr: v.allocKB, texMB: v.texMB, bufMB: v.bufMB, ppl: v.people, car: v.vehicles, scale: v.scale, size: v.size }])));
if (out.errors.length) console.log('ERRORS', out.errors); await browser.close(); process.exit(out.errors.length ? 1 : 0);
