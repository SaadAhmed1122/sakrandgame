// Street talk in the browser: node tests/e2e/gossip.mjs [screenshot folder]   Checks that the Sindhi voices sound and the bubble sits over the speaker.
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const out = process.argv[2], server = await createServer({ server: { port: 5320, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok   ' : 'FAIL ', what); };
try {
  await Promise.all([['desktop', { viewport: { width: 1280, height: 720 } }, 'en'], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'sd'], ['urdu', { viewport: { width: 1280, height: 720 } }, 'ur']].map(async ([name, options, lang]) => {
    const page = await browser.newPage(options); page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message); }); page.on('console', (m) => { if (/could not be loaded/.test(m.text())) { bad++; console.log(m.text()); } });
    await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${name === 'phone' ? 'low' : 'high'}`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: 60000 }); await page.mouse.click(5, 5);
    await page.evaluate(async (lang) => { window.game.parts.settings.set('language', lang); (await import('/src/core/bus.ts')).intents.emit('newGame', { difficulty: 'normal' }); }, lang); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 });
    const speech = await page.evaluate(() => window.game.parts.settings.value.voiceLang); if (lang !== 'en') check(speech === lang, `${name}: choosing ${lang} also chooses the voice (${speech})`); /* English is the start setting, with Urdu voices */
    if (lang === 'sd') {
      const clips = []; page.on('request', (r) => { const m = /voice\/(\w+\/\w+)\.mp3/.exec(r.url()); if (m) clips.push(m[1]); });
      const chat = await page.evaluate(async () => {
        const g = window.game.sim.world; g.dialogue.stop(); g.tasks.stop(); g.missions.active = null; g.missions.autoStart = 0;
        const at = g.places.stand('station'); g.player.teleport(at.x, at.z, 0, 0); await new Promise((ok) => setTimeout(ok, 600));
        const n = g.people.spawn('man_a', g.player.pos.x + 1.2, 0, g.player.pos.z, 0, 'stand'); await new Promise((ok) => setTimeout(ok, 200)); g.street.near = n; const started = g.street.start();
        const { graph } = window.game.audio.engine, an = graph.ctx.createAnalyser(), buf = new Float32Array(2048); an.fftSize = 2048; graph.buses.voice.connect(an); let peak = 0; const said = [];
        for (let i = 0; i < 90; i++) { await new Promise((ok) => setTimeout(ok, 50)); const l = g.dialogue.line; if (l?.you) { an.getFloatTimeDomainData(buf); peak = Math.max(peak, Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / 2048)); if (!said.includes(l.text.sd)) said.push(l.text.sd); } }
        g.dialogue.stop(); return { started, peak: +peak.toFixed(3), said };
      });
      check(chat.started && chat.peak > 0.02 && clips.some((c) => c.startsWith('sd/sd3_')), `${name}: the player is heard speaking Sindhi, ${JSON.stringify(chat)}`);
    }
    for (const [scene, place, kind] of [['friends', 'station', 'traveller'], ['stall', 'shahi_bazaar', 'customer'], ['charpoy', 'shahi_bazaar', 'sit']]) {
      const found = await page.evaluate(([place, kind]) => {
        const g = window.game.sim.world, l = g.people.anchors.list; g.dialogue.stop(); g.tasks.stop(); g.missions.active = null; g.missions.autoStart = 0; g.clock.view.minutes = 660; g.gossip.stop(); g.gossip.rest = 1.5;
        const p = g.places.stand(place), near = l.filter((a) => a.kind === kind && !a.women && l.filter((b) => b.ring === a.ring).length > 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
        for (const a of near.slice(0, 12)) {
          const m = l.filter((b) => b.ring === a.ring), cx = m.reduce((s, b) => s + b.x, 0) / m.length, cz = m.reduce((s, b) => s + b.z, 0) / m.length;
          const spots = Array.from({ length: 12 }, (_, i) => [cx + Math.sin(i * 0.5236) * 4.6, cz + Math.cos(i * 0.5236) * 4.6]).filter(([x, z]) => { const f = g.places.free(x, z); return Math.hypot(f.x - x, f.z - z) < 0.1 && g.lineOfSight(x, 1.6, z, cx, 1.6, cz) && g.collision.raycast(x, 1.6, z, (x - cx) / 4.6, 0, (z - cz) / 4.6, 5) > 4; });
          if (!spots.length) continue;
          const [x, z] = spots[0], yaw = Math.atan2(cx - x, cz - z);
          g.player.teleport(x, z, yaw, 0); g.people.lastX = x; g.people.lastZ = z; /* no refill of the streets */ for (const n of [...g.people.list]) g.people.remove(n);
          for (const b of m) { const i = l.indexOf(b); if (!b.used) g.people.fill(i); } for (const n of g.people.list) if (n.char.startsWith('woman')) n.char = 'man_a';
          window.game.rig.snap(yaw + 0.32); return true;
        }
        return false;
      }, [place, kind]);
      check(found, `${name}: a place for the ${scene}`); if (!found) continue;
      const spoke = await page.waitForFunction('window.game.sim.world.gossip.speaker !== null', null, { timeout: 12000 }).then(() => true, () => false); check(spoke, `${name}: the ${scene} start to talk`); if (!spoke) continue;
      const r = await page.evaluate(async () => {
        const { graph } = window.game.audio.engine, an = graph.ctx.createAnalyser(), buf = new Float32Array(2048); an.fftSize = 2048; graph.buses.voice.connect(an); let peak = 0, seen = 0;
        for (let i = 0; i < 50; i++) { await new Promise((ok) => setTimeout(ok, 50)); an.getFloatTimeDomainData(buf); peak = Math.max(peak, Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / 2048)); const b = document.querySelector('.bubble'); if (!b.hidden) seen++; }
        const q = document.querySelector('.bubble').getBoundingClientRect(); return { peak: +peak.toFixed(3), seen, text: document.querySelector('.bubble').textContent, box: [q.left, q.top, q.right, q.bottom].map(Math.round), people: window.game.sim.world.people.list.length };
      });
      check(r.peak > 0.02, `${name}: voices are heard (${r.peak})`); check(r.seen > 20, `${name}: bubble visible, ${JSON.stringify(r)}`);
      if (out) await page.screenshot({ path: `${out}/gossip_${name}_${scene}.png` });
    }
    await page.close();
  }));
} catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
