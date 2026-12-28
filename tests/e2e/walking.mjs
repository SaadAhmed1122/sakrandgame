// Which background sounds are heard on foot: node tests/e2e/walking.mjs   Prints the loudness of each layer and fails when calm weather has wind.
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const server = await createServer({ server: { port: 5310, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message); });
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=low`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 60000 }); await page.mouse.click(5, 5);
  await page.evaluate(async () => { (await import('/src/core/bus.ts')).intents.emit('newGame', { difficulty: 'normal' }); }); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 }); await page.waitForTimeout(2500);
  for (const [name, place, weather] of [['bus terminal', 'bus_stop', 'clear'], ['home street', 'safehouse', 'clear'], ['bazaar', 'shahi_bazaar', 'clear'], ['canal bridge', 'canal_bridge', 'clear'], ['village', 'village', 'clear'], ['dust storm', 'village', 'dust']]) {
    await page.evaluate(([place, weather]) => { const g = window.game.sim.world, p = g.places.stand(place); g.dialogue.stop(); g.tasks.stop(); g.missions.active = null; g.missions.autoStart = 0; g.clock.view.minutes = 660; g.clock.view.weather = weather; g.clock.view.weatherBlend = 1; g.player.teleport(p.x, p.z, 0, p.y); }, [place, weather]);
    await page.keyboard.down('w'); await page.waitForTimeout(1500);
    const r = await page.evaluate(async () => {
      const e = window.game.audio.engine, ctx = e.graph.ctx, taps = { ...Object.fromEntries(Object.entries(e.ambience.layers).map(([k, l]) => [k, l.pan])), steps: e.graph.buses.sfx, music: e.graph.buses.music };
      const an = Object.entries(taps).map(([k, n]) => { const a = ctx.createAnalyser(); a.fftSize = 2048; n.connect(a); return [k, a, n, 0, 0]; }), buf = new Float32Array(2048);
      for (let i = 0; i < 50; i++) { await new Promise((ok) => setTimeout(ok, 50)); for (const a of an) { a[1].getFloatTimeDomainData(buf); a[3] += buf.reduce((s, v) => s + v * v, 0) / 2048; } }
      return Object.fromEntries(an.map(([k, a, n, sum]) => { n.disconnect(a); return [k, +Math.sqrt(sum / 50).toFixed(4)]; }));
    });
    await page.keyboard.up('w'); console.log(name.padEnd(13), JSON.stringify(r));
    if (weather === 'clear' && r.wind > 0.0005) { bad++; console.log('FAIL  wind in calm weather'); } if (weather === 'dust' && r.wind < 0.005) { bad++; console.log('FAIL  no wind in a dust storm'); }
  }
} catch (e) { bad++; console.log('FAIL', e.message.slice(0, 300)); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
