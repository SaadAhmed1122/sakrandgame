// The test bot plays real missions inside the running browser game: node tests/e2e/missions.mjs [first id] [count] [speed] [shots dir]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const [first = 'c1_m1', count = '1', speed = '1', out] = process.argv.slice(2);
const server = await createServer({ server: { port: 5270, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0; const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 400)));
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=medium`); await page.waitForFunction('window.game', null, { timeout: 60000 });
  await page.evaluate(async () => { window.bus = await import('/src/core/bus.ts'); window.done = []; window.lost = []; window.bus.events.on('missionCompleted', (e) => window.done.push(e.id)); window.bus.events.on('missionFailed', (e) => window.lost.push(`${e.id}: ${e.reason.en}`)); window.bus.intents.emit('newGame', { difficulty: 'normal' }); });
  await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 });
  const ids = await page.evaluate(async ([from, n, k]) => {
    const { MISSIONS } = await import('/src/data/missions.ts'), { Bot } = await import('/tests/gameplay/bot.ts'), { idleInput } = await import('/src/gameplay/world.ts');
    const at = MISSIONS.findIndex((m) => m.id === from), g = window.game;
    if (at > 0) { g.sim.world.missions.abort(); for (const m of MISSIONS.slice(0, at)) g.sim.world.missions.completed.add(m.id); }
    // The bot only decides; the game itself steps the simulation, so nothing bypasses the real loop. Called again after a retry, which builds a new simulation.
    window.attach = () => {
      const sim = g.sim, input = idleInput(), real = sim.step.bind(sim);
      const bot = new Bot({ sim: { world: sim.world, step() {} }, input, log: [], intents: window.bus.intents, events: { on() {} } });
      g.parts.input.sample = () => { bot.tick(); return input; };
      sim.step = (i) => { real(i); for (let n = 1; n < k && g.parts.state.state === 'PLAYING'; n++) { bot.tick(); real(input); } };
    };
    window.attach();
    // The real screens open; the test answers for the player after a second. The last button of the police dialog pays the fine.
    window.bus.events.on('minigame', (e) => setTimeout(() => { window.bus.intents.emit('minigameResult', { kind: e.kind, success: true, score: e.target }); window.bus.intents.emit('resume', {}); }, 1000));
    window.bus.events.on('bribeOffer', () => setTimeout(() => { [...document.querySelectorAll('.screen button')].filter((e) => e.offsetParent).at(-1)?.click(); }, 1000));
    return MISSIONS.slice(at, at + n).map((m) => ({ id: m.id, title: m.title.en, place: m.place }));
  }, [first, Number(count), Number(speed)]);
  for (const m of ids) {
    const t0 = Date.now();
    await page.evaluate((d) => { const g = window.game, w = g.sim.world; if (w.missions.active?.id === d.id || (d.id === 'c1_m1' && w.missions.completed.size === 0)) return; const p = w.places.stand(d.place); w.player.driving.leaveNow(); w.player.teleport(p.x, p.z, 0, p.y); window.bus.intents.emit('startMission', { id: d.id }); }, m);
    if (out) { await page.waitForTimeout(12000 / Number(speed) + 1500); await page.screenshot({ path: `${out}/m_${m.id}.png` }); }
    let tries = 1;
    for (; ; tries++) {
    let last = '', same = 0; // give up when nothing changes for 40 s
    while (same < 8 && !(await page.evaluate((id) => window.done.includes(id) || window.lost.length > 0 || window.game.parts.state.state === 'GAME_OVER', m.id))) {
      await page.waitForTimeout(5000);
      const now = await page.evaluate(() => { const g = window.game, w = g.sim.world, p = w.player; return `${g.parts.state.state} step ${w.tasks.index} ${w.tasks.objective?.type} at ${p.pos.x.toFixed(0)},${p.pos.z.toFixed(0)} ${p.mode} screen ${document.querySelector('.screen h1, .screen h2')?.textContent ?? '-'} stars ${g.sim.view.hud.stars}`; });
      same = now === last ? same + 1 : 0; if (now !== last && process.env.TRACE) console.log('   ', now); last = now;
    }
    if (same >= 8) console.log('    stuck:', last);
    const lost = await page.evaluate(() => window.game.parts.state.state === 'GAME_OVER' ? window.lost.splice(0).join() || 'lost' : null);
    if (!lost || tries >= 3) break;
    console.log(`    retry ${tries} after: ${lost}`);
    await page.getByRole('button', { name: /retry/i }).click(); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 }); await page.evaluate(() => { window.lost.length = 0; window.attach(); });
    }
    const r = await page.evaluate((id) => { const v = window.game.sim.view; return { ok: window.done.includes(id), lost: window.lost.splice(0), money: v.hud.money, state: window.game.parts.state.state, step: window.game.sim.world.tasks.index }; }, m.id);
    if (!r.ok) bad++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${m.id} ${m.title}  ${Math.round((Date.now() - t0) / 1000)} s real, attempt ${tries}  ${JSON.stringify(r)}`);
    if (!r.ok) { if (out) await page.screenshot({ path: `${out}/m_fail.png` }); break; }
    await page.waitForTimeout(1500);
  }
} catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); } finally { await browser.close(); await server.close(); }
console.log(errors.length ? `console errors: ${[...new Set(errors)].slice(0, 5).join(' | ')}` : 'no console errors');
process.exit(bad || errors.length ? 1 : 0);
