// Pictures of every battle screen with made-up values: node tests/ui/bench/shots.mjs <dir> [sizes] [languages] [scenes]
import { mkdirSync } from 'node:fs'; import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const [out, sizes = '640x320,915x412,1440x900', langs = 'en,ur,sd', only = ''] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5291, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const noise = `(k,f,s,y=0)=>{const p=bench.sim.player.pose,a=bench.cam.yaw+s;bench.events.emit('noise',{kind:k,x:p.x+Math.sin(a)*f,y:p.y+y,z:p.z+Math.cos(a)*f,by:9,gun:k==='shot'?'rifle':null,reach:k==='step'?40:500,surface:'dirt',gait:'sprint',muffled:false})}`;
const S = {
  title: null, setup: null,
  hud: `bench.battle.b.near=[bench.battle.b.near[0]];const n=${noise};n('step',12,2.3);n('shot',90,-1.2,5);n('explosion',60,.9);bench.events.emit('hitMarker',{damage:30,head:true,armour:false,out:false});bench.events.emit('hurt',{damage:9,yaw:bench.cam.yaw+2.6,cause:'rifle'});for(const k of [{by:'Bashir',who:'Zulfiqar',cause:'shotgun',head:false,mine:false,me:false,metres:9},{by:null,who:'Ghulam Rasool',cause:'zone',head:false,mine:false,me:false,metres:0},{by:'Shahnawaz',who:'Imdad',cause:'frag',head:false,mine:false,me:false,metres:12},{by:'You',who:'Bashir',cause:'rifle',head:true,mine:true,me:false,metres:80}])bench.events.emit('killFeed',k);bench.events.emit('zoneNotice',{kind:'soon',phase:3,seconds:60});bench.events.emit('comms',{id:'enemy',by:3,name:'Shahnawaz',text:{en:'Enemy ahead!',ur:'سامنے دشمن ہے!',sd:'سامهون دشمن آهي!'}})`,
  busy: `Object.assign(bench.battle.b.me,{outside:true,reloading:.6,health:21});bench.battle.b.zone.shrinking=true;bench.events.emit('battleHint',{id:'bag_full'})`,
  heal: `Object.assign(bench.battle.b.me,{using:{id:'first_aid',done:.4},stunned:2.5})`,
  scope: `Object.assign(bench.battle.b.me,{ads:true,scope:4,spread:.001});bench.cam.fov=18`,
  plane: `Object.assign(bench.battle.b.me,{mode:'plane',altitude:260});bench.battle.b.phase='plane';bench.battle.b.near=[];bench.cam.pitch=-.5`,
  chute: `Object.assign(bench.battle.b.me,{mode:'chute',altitude:120});bench.battle.b.near=[];bench.cam.pitch=-.5`,
  bag: 'KEY:Tab:bag', comms: 'KEY:t:comms', map: 'KEY:m:map', pause: 'KEY:Escape:pause', controls: 'KEY:Escape:pause',
  won: `bench.events.emit('battleOver',{rank:1,total:40,kills:7,damage:912,headshots:3,seconds:1123,by:null})`,
  lost: `Object.assign(bench.battle.b.me,{mode:'out',health:0});bench.battle.b.watching=3;bench.battle.b.near=[];bench.events.emit('battleOver',{rank:14,total:40,kills:3,damage:412,headshots:1,seconds:731,by:{name:'Shahnawaz',cause:'sniper'}})`,
  watch: `Object.assign(bench.battle.b.me,{mode:'out',health:0});bench.battle.b.watching=3;bench.battle.b.near=[]`,
};
// Pairs of parts that must never touch each other on the screen.
const overlaps = () => {
  const list = [...document.querySelectorAll('.compass,.zone>*,.radar,.counts,.kills li,.vitals,.weapon .card-now,.weapon .slots,.loot,.said,.hint,.watch,.air-go,.air .tip,.height,.bt-touch .tbtn')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width);
  const bad = [], name = (e) => (e.className.baseVal ?? e.className) + '';
  for (const [i, a] of list.entries()) { const p = a.getBoundingClientRect(); if (p.left < -1 || p.top < -1 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) bad.push(`${name(a)} outside`);
    for (const b of list.slice(i + 1)) { if (a.contains(b) || b.contains(a)) continue; const q = b.getBoundingClientRect(), x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (x > 1.5 && y > 1.5) bad.push(`${name(a)} / ${name(b)} ${x.toFixed(0)}x${y.toFixed(0)}`); } }
  for (const e of document.querySelectorAll('#ui button')) if (e.checkVisibility({ visibilityProperty: true })) { const r = e.getBoundingClientRect(); if (r.width && document.querySelector('[data-touch]') && (r.width < 47.5 || r.height < 47.5)) bad.push(`small ${name(e)} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); }
  for (const e of document.querySelectorAll('.bt *, .screen *')) if (e.checkVisibility({ visibilityProperty: true }) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { const f = parseFloat(getComputedStyle(e).fontSize); if (f < 11.99) bad.push(`text ${f} ${name(e)}`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === 'hidden') bad.push(`cut ${name(e)}`); }
  return [...new Set(bad)];
};
let failed = 0;
for (const size of sizes.split(',')) for (const lang of langs.split(',')) {
  const [width, height] = size.split('x').map(Number), phone = width < 1000;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
  page.on('pageerror', (e) => { failed++; console.log('ERROR', e.message); }); page.on('console', (m) => { if (m.type() === 'error') { failed++; console.log('CONSOLE', m.text().slice(0, 200), m.location().url); } });
  await page.goto(`${server.resolvedUrls.local[0]}tests/ui/bench/battle.html`); await page.waitForFunction("window.bench?.state.state === 'MENU'", null, { timeout: 60000 });
  await page.evaluate((l) => bench.settings.set('language', l), lang); await page.waitForTimeout(700);
  for (const [name, run] of Object.entries(S)) {
    if (only && !only.split(',').includes(name)) continue;
    if (name === 'setup') { const b = page.locator('.btn-battle'); await (phone ? b.tap() : b.click()); }
    if (run !== null) {
      await page.evaluate(() => { const b = window.bench; if (b.state.state === 'PLAYING') b.state.go('PAUSED'); if (b.state.state === 'PAUSED') b.state.go('MENU'); b.cam.fov = 62; b.cam.pitch = 0; b.begin(); }); await page.waitForTimeout(450);
      if (run.startsWith('KEY:')) { const [, key, tap] = run.split(':'); if (phone) await page.evaluate((t) => bench.input.touch.tap(t), tap); else await page.keyboard.press(key); if (name === 'controls') { await page.waitForTimeout(400); { const b = page.locator('.screen .btn-plank').nth(1); await (phone ? b.tap() : b.click()); } } } else await page.evaluate(`(()=>{${run}})()`);
      await page.waitForTimeout(name === 'won' || name === 'lost' ? 2300 : run.startsWith('KEY') ? 700 : 160);
    } else await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}_${size}_${lang}.png` });
    const bad = await page.evaluate(overlaps); failed += bad.length; if (bad.length) console.log(`${name} ${size} ${lang}: ${bad.join('; ')}`);
  }
  await page.close();
}
await browser.close(); await server.close(); console.log(failed ? `${failed} problems` : 'no overlaps, no small targets, no small text');
