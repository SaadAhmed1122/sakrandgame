// Starts and leaves battles, then changes between story and battle, and prints what stays behind: node tests/e2e/battleLeak.mjs [battles]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const n = Number(process.argv[2] ?? 5), server = await createServer({ server: { port: 5335, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  Date.now = () => 1766900000000; // the same match every time, so growth is not chance
  const live = (window.__live = { listeners: 0, nodes: 0, playing: 0 }), add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const seen = new WeakMap(); // target -> set of keys; only window and document stay for ever
  EventTarget.prototype.addEventListener = function (t, f, o) { const x = this ?? window; if (x === window || x === document) { const k = seen.get(x) ?? seen.set(x, new Map()).get(x), id = [t, f]; if (f && ![...k.keys()].some((a) => a[0] === t && a[1] === f)) { k.set(id, 1); live.listeners++; const s = o?.signal; if (s) add.call(s, 'abort', () => { if (k.delete(id)) live.listeners--; }); if (o?.once) add.call(x, t, () => { if (k.delete(id)) live.listeners--; }, { once: true }); } } return add.call(this, t, f, o); };
  EventTarget.prototype.removeEventListener = function (t, f, o) { const k = seen.get(this ?? window); if (k) for (const id of k.keys()) if (id[0] === t && id[1] === f) { k.delete(id); live.listeners--; } return rem.call(this, t, f, o); };
  const con = AudioNode.prototype.connect, dis = AudioNode.prototype.disconnect, linked = new Map(); window.__linked = linked;
  AudioNode.prototype.connect = function (...a) { linked.set(this, 1); return con.apply(this, a); }; AudioNode.prototype.disconnect = function (...a) { if (!a.length) linked.delete(this); return dis.apply(this, a); };
  const start = AudioScheduledSourceNode.prototype.start; AudioScheduledSourceNode.prototype.start = function (...a) { live.playing++; add.call(this, 'ended', () => { live.playing--; linked.delete(this); }); return start.apply(this, a); };
});
await page.goto(`${server.resolvedUrls.local[0]}?dev&q=medium`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 60000 }); await page.mouse.click(5, 5);
const rows = await page.evaluate(async (n) => {
  const { intents, events } = await import('/src/core/bus.ts'), g = window.game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (s) => { while (g.parts.state.state !== s) await wait(50); }, rows = [], r = g.parts.renderer;
  // Subscriptions made after the menu came up; those that end again are taken off.
  const watch = (b) => { const c = { n: 0 }, on = b.on.bind(b); b.on = (t, f) => { const off = on(t, f); let live = true; c.n++; return () => { if (live) { live = false; c.n--; } off(); }; }; return c; }, ev = watch(events), int = watch(intents);
  const count = async (what) => { await wait(1500); for (let i = 0; i < 3; i++) { window.gc?.(); await wait(60); } rows.push({ what, geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs.length, heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1), dom: document.querySelectorAll('*').length, listeners: window.__live.listeners, playing: window.__live.playing, linked: window.__linked.size, events: ev.n, intents: int.n }); };
  const quit = async () => { intents.emit('pause', {}); intents.emit('quitToMenu', {}); await until('MENU'); };
  /** From the plane over a fight to the end, and noise of every kind. */
  const battle = async () => { intents.emit('startBattle', { difficulty: 'normal' }); await until('PLAYING'); const m = g.sim.match, step = (s) => { for (let i = 0; i < s * 60; i++) g.sim.step(g.parts.input.sample(g.rig.yaw, g.rig.pitch)); }; m.combat.hurt = ((f) => (w, ...a) => { if (w !== m.me) f(w, ...a); })(m.combat.hurt.bind(m.combat)); await wait(500); step(90); await wait(700); for (const k of ['frag', 'smoke', 'stun']) m.combat.grenades.throw(m.me, k); m.me.bag.add('rifle', 1); m.me.bag.add('ammo_heavy', 60); m.me.cmd.slot = 0; g.parts.input.touch.fire = true; await wait(1500); step(200); await wait(700); await quit(); };
  const story = async () => { intents.emit('newGame', { difficulty: 'normal' }); await until('PLAYING'); await wait(1500); await quit(); };
  await count('menu');
  for (let i = 1; i <= n; i++) { await battle(); await count(`battle ${i}`); }
  for (let i = 1; i <= 3; i++) { await story(); await count(`story ${i}`); await battle(); await count(`battle after story ${i}`); }
  return rows;
}, n);
console.table(rows); console.log(errors.length ? `ERRORS ${[...new Set(errors)].join(' | ')}` : 'no errors'); await browser.close(); process.exit(errors.length ? 1 : 0);
