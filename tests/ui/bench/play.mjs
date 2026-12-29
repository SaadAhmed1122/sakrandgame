// Uses the battle interface by touch and by keyboard, looks at effects and measures: node tests/ui/bench/play.mjs [dir for pictures]
import { mkdirSync } from 'node:fs'; import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5292, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0; const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
const open = async (options, q) => {
  const page = await browser.newPage(options); page.on('pageerror', (e) => check('no error', false, e.message));
  await page.goto(`${server.resolvedUrls.local[0]}tests/ui/bench/battle.html?q=${q}`); await page.waitForFunction("window.bench?.state.state === 'MENU'", null, { timeout: 60000 });
  await page.evaluate(() => bench.begin()); await page.waitForTimeout(600); return page;
};
const sent = (p) => p.evaluate(() => bench.sent.splice(0)), current = (p) => p.evaluate(() => document.querySelector('.screen')?.className ?? '');
try {
  const phone = await open({ viewport: { width: 740, height: 340 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'low'), cdp = await phone.context().newCDPSession(phone);
  const fingers = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
  const down = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchStart'); }, move = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchMove'); }, up = async (id) => { const p = fingers.get(id); fingers.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p && fingers.size ? [p] : [] }); };
  const mid = async (s) => { const b = await phone.locator(s).first().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const touch = () => phone.evaluate(() => ({ fire: bench.input.touch.fire, ads: bench.input.touch.ads, look: bench.looked.x, x: bench.input.touch.moveX, y: bench.input.touch.moveY }));
  const hit = async (s) => { await down(7, ...(await mid(s))); await phone.waitForTimeout(60); await up(7); await phone.waitForTimeout(350); };
  // What the engine hears from the buttons in one frame.
  const frame = () => phone.evaluate(() => { const f = bench.input.sample(0); return { jump: f.jump, take: f.interact, b: { ...f.battle } }; });
  await phone.evaluate(() => { window.log = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, (e) => log.push(`${t}${e.pointerId} ${e.target.className}`), true); });
  await frame(); const f = await mid('.t-fire'); let a = await touch(); await down(1, ...f); check('fire is held', (await touch()).fire);
  for (let i = 1; i < 9; i++) await move(1, f[0] - i * 9, f[1]); await phone.waitForTimeout(80); let b = await touch(); check('the firing thumb turns the view', b.fire && Math.abs(b.look - a.look) > 0.05, (b.look - a.look).toFixed(2));
  await down(2, 170, 250); await move(2, 170, 190); await phone.waitForTimeout(60); b = await touch(); check('stick works while firing', b.fire && Math.hypot(b.x, b.y) > 0.5);
  await down(3, ...(await mid('.t-fire2'))); await up(1); check('left fire takes over', (await touch()).fire); await up(3); check('letting go stops', !(await touch()).fire, await phone.evaluate(() => log.join(', '))); await up(2);
  await down(1, ...f); fingers.clear(); await send('touchCancel'); check('a cancelled touch lets go', !(await touch()).fire);
  await hit('.t-aim'); check('aim stays on', (await touch()).ads); await hit('.t-aim'); check('aim off', !(await touch()).ads); await frame();
  await hit('.t-reload'); check('reload', (await frame()).b.reload); await hit('.t-heal'); check('heal', (await frame()).b.heal); await hit('.t-throw'); check('throw takes slot 5', (await frame()).b.slot === 4); await hit('.loot'); check('take from the ground', (await frame()).take); await hit('.bt-fight .t-jump'); check('jump', (await frame()).jump); await hit('.fire-mode'); check('fire mode', (await frame()).b.nextMode); await hit('.in-hand'); { const s = (await frame()).b.slot; check('next gun', s !== null, `slot ${s}`); }
  await down(1, ...f); await hit('.t-m-bag'); check('bag opens and the finger on fire is let go', /bt-bag/.test(await current(phone)) && !(await touch()).fire && (await phone.evaluate(() => bench.state.state)) === 'PLAYING'); await up(1); await sent(phone);
  await hit('.bag-near .bag-main'); check('take by tap', (await sent(phone)).join().includes('"take":11')); await hit('.bag-pack .bag-drop'); check('drop by tap', (await sent(phone)).join().includes('"drop":{"id":"ammo_heavy","count":30}'));
  await hit('.bag-close'); check('bag closes', (await current(phone)) === ''); await hit('.radar'); check('map opens by the radar', /bt-map/.test(await current(phone))); await hit('.bt-map .board-head button'); check('map closes', (await current(phone)) === '');
  await hit('.t-m-comms'); await hit('.petal.p6'); check('message by touch', (await sent(phone)).includes('sendComms {"id":"thanks"}') && (await current(phone)) === '');
  await phone.evaluate(() => bench.settings.set('leftHanded', true)); await phone.waitForTimeout(200); if (out) await phone.screenshot({ path: `${out}/left_handed.png` }); await phone.close();

  const page = await open({ viewport: { width: 1440, height: 900 } }, 'high'); const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(350); };
  await key('Tab'); check('Tab opens the bag', /bt-bag/.test(await current(page))); await sent(page); await key('Enter'); check('Enter takes the first thing', (await sent(page)).join().includes('"take":11'));
  await page.evaluate(() => { bench.battle.b.near = bench.battle.b.near.slice(1); }); await page.waitForTimeout(300); check('focus stays in the list', await page.evaluate(() => Boolean(document.activeElement.closest('.bag-near')))); await key('ArrowDown'); await key('ArrowRight'); check('arrows walk the bag', await page.evaluate(() => Boolean(document.activeElement.closest('.bag-panel'))));
  await key('Tab'); check('Tab closes the bag', (await current(page)) === ''); await key('i'); await key('Escape'); check('Escape closes and does not pause', (await current(page)) === '' && (await page.evaluate(() => bench.state.state)) === 'PLAYING');
  await key('t'); await sent(page); await key('1'); check('digit sends a message', (await sent(page)).includes('sendComms {"id":"enemy"}')); await key('m'); await key('m'); check('M opens and closes the map', (await current(page)) === '');
  await page.evaluate(() => { bench.battle.b.me.mode = 'out'; bench.battle.b.watching = 3; bench.events.emit('battleOver', { rank: 9, total: 40, kills: 1, damage: 90, headshots: 0, seconds: 300, by: null }); }); await page.waitForTimeout(2200); check('result appears', /bt-result/.test(await current(page)));
  await page.getByRole('button', { name: 'Watch the others' }).click(); await page.waitForTimeout(300); await sent(page); await key('Space'); check('Space watches the next', (await sent(page)).includes('watchNext {}')); await page.getByRole('button', { name: 'Results' }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Main menu' }).click(); await page.waitForTimeout(500); check('to the menu, by way of the pause', (await page.evaluate(() => bench.state.state)) === 'MENU');
  await page.evaluate(() => { bench.begin(); }); await page.waitForTimeout(500);
  check('no old result in the next match', (await current(page)) === '');

  for (const q of ['low', 'high']) {
    const p = q === 'high' ? page : await open({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'low');
    await p.evaluate(() => { const b = bench.battle.b; b.crates = []; b.zone.blue.r = 0; bench.view.fighters.forEach((f) => { f.anim = 'idle'; }); }); await p.waitForTimeout(1500); const before = await p.evaluate(() => bench.draws.now);
    const at = (d, s = 0) => `{const p=bench.sim.player.pose,s=Math.sin(bench.cam.yaw),c=Math.cos(bench.cam.yaw);var X=p.x+s*${d}-c*${s},Y=p.y,Z=p.z+c*${d}+s*${s};}`;
    await p.evaluate(`${at(16, 2)};bench.battle.b.zone.blue={x:X,z:Z,r:60};bench.battle.b.clouds=[{id:1,x:X,y:Y,z:Z,r:5,density:1}];`); await p.evaluate(`${at(60, -10)};bench.battle.b.crates=[{id:1,pose:{x:X,y:Y,z:Z,px:X,py:Y,pz:Z,yaw:0,pyaw:0},kind:'supply',landed:true,smoke:true,opened:false}]`);
    await p.waitForTimeout(500); await p.evaluate(`${at(14, -4)};bench.events.emit('burst',{kind:'frag',x:X,y:Y,z:Z});bench.view.fighters[0].anim='out';for(let i=0;i<4;i++)bench.events.emit('tracer',{by:2+i,gun:'rifle',from:{x:X+i,y:Y+1.4,z:Z},to:{x:X-9*i,y:Y+3+i,z:Z+60},speed:260,hit:'wall'});for(const k of ['brick','metal','dirt'])bench.events.emit('noise',{kind:'impact',x:X+1.5,y:Y+1,z:Z-3,by:2,gun:null,reach:20,surface:k,gait:null,muffled:false})`);
    await p.waitForTimeout(70); if (out) await p.screenshot({ path: `${out}/fx_${q}_1.png` }); const after = await p.evaluate(() => bench.draws.now); await p.waitForTimeout(700); if (out) await p.screenshot({ path: `${out}/fx_${q}_2.png` });
    check(`${q}: extra draw calls at most 8`, after - before <= 8, `${after - before} (${before} to ${after})`);
    await p.evaluate(`bench.events.emit('burst',{kind:'stun',x:bench.sim.player.pose.x+Math.sin(bench.cam.yaw)*9,y:bench.sim.player.pose.y,z:bench.sim.player.pose.z+Math.cos(bench.cam.yaw)*9});{const p=bench.sim.player.pose;bench.battle.b.clouds=[{id:1,x:p.x,y:p.y,z:p.z,r:6,density:1}]}`); await p.waitForTimeout(100); if (out) await p.screenshot({ path: `${out}/fx_${q}_3.png` });
    if (out) { await p.evaluate(`bench.battle.b.clouds=[];`); await p.waitForTimeout(900); await p.evaluate(`{const s=Math.sin(bench.cam.yaw),c=Math.cos(bench.cam.yaw),o=bench.sim.player.pose;for(let i=0;i<4;i++)bench.events.emit('tracer',{by:20+i,gun:'rifle',from:{x:o.x+s*(8+i*3)+c*(i-1),y:o.y+1.4,z:o.z+c*(8+i*3)-s*(i-1)},to:{x:o.x+s*70+c*(i*8-12),y:o.y+4,z:o.z+c*70-s*(i*8-12)},speed:14,hit:'wall'})}`); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/fx_${q}_4.png` }); }
    const t = await p.evaluate(async () => { bench.times.length = 0; for (let i = 0; i < 300; i++) { const b = bench.battle.b; bench.cam.yaw += 0.01; b.me.health = 100 - (i % 90); b.me.bag.guns[0].mag = i % 30; b.zone.seconds -= 1 / 60; b.me.spread = 0.01 + (i % 20) / 900; if (i % 20 === 0) bench.events.emit('noise', { kind: 'shot', x: 0, y: 0, z: 0, by: 9, gun: 'rifle', reach: 5000, surface: null, gait: null, muffled: false }); await new Promise(requestAnimationFrame); } const s = bench.times.toSorted((a, b) => a - b); return { mean: s.reduce((a, b) => a + b, 0) / s.length, p95: s[Math.floor(s.length * 0.95)], max: s.at(-1) }; });
    console.log(`      ${q}: one interface update ${t.mean.toFixed(2)} ms on average, ${t.p95.toFixed(2)} ms at 95 %, ${t.max.toFixed(2)} ms at most`);
  }
} catch (e) { check('ran to the end', false, e.message.slice(0, 500)); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
