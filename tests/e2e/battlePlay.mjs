// Plays a battle with real keys, mouse and fingers, takes pictures and looks for overlapping parts of the interface:
//   node tests/e2e/battlePlay.mjs <shots dir> [en|ur|sd] [WxH] [touch] [quality]
import { chromium } from 'playwright-core'; import { createServer } from 'vite'; import { mkdirSync } from 'node:fs';
const [out, lang = 'en', size = '1440x900', touchArg = '', q = 'low'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), touch = touchArg === 'touch';
if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5290, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0; const errors = [], tag = `${lang}_${size}`;
const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
try {
  const ctx = await browser.newContext(touch ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: w, height: h } }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const wait = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a), key = (k) => page.keyboard.press(k);
  const until = (f, ms = 30000, a) => page.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false), inState = (s, ms) => until((x) => window.game?.parts.state.state === x, ms, s);
  const fingers = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
  const down = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchStart'); }, move = async (id, x, y) => { fingers.set(id, { x, y, id }); await send('touchMove'); }, up = async (id) => { fingers.delete(id); await send('touchEnd'); };
  const mid = async (sel) => { const b = await page.locator(`${sel} >> visible=true`).first().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; };
  /** One press on a part of the page, by finger or by mouse. */
  const press = async (sel, ms = 80) => { const p = await mid(sel); if (touch) { await down(9, ...p); await wait(ms); await up(9); } else await page.mouse.click(...p); await wait(350); };
  /** Everything visible with text or a role that covers something else, or leaves the screen. */
  const look = async (name) => {
    if (out) await page.screenshot({ path: `${out}/${tag}_${name}.jpg`, type: 'jpeg', quality: 80 });
    const found = await ev(() => {
      const sel = '.bt .compass, .bt .zone-plate, .bt .notice, .bt .far, .bt .radar, .bt .counts, .bt .kills li, .bt .said, .bt .hint, .bt .watch, .bt .vitals, .bt .weapon, .bt .loot, .bt .height, .bt .tip, .bt .air-go, .bt-touch .tbtn, .bt-bag .bag-panel > section, .bag-close, .bt-comms .petal, .result-board > *, .planks > *, .board-head, .board-foot > *, .titled';
      const seen = [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[hidden]')).map((e) => ({ e, r: e.getBoundingClientRect(), n: (e.className?.baseVal ?? e.className).toString().slice(0, 28) + (e.textContent ? `"${e.textContent.trim().slice(0, 18)}"` : '') })).filter((x) => x.r.width > 2 && x.r.height > 2);
      const res = [], over = document.querySelector('.screens .screen');
      for (let i = 0; i < seen.length; i++) {
        const a = seen[i]; if (a.r.left < -2 || a.r.top < -2 || a.r.right > innerWidth + 2 || a.r.bottom > innerHeight + 2) res.push(`off screen: ${a.n}`);
        for (const c of a.e.querySelectorAll('*')) if (c.children.length === 0 && c.textContent.trim() && c.scrollWidth > c.clientWidth + 3 && c.clientWidth > 0 && getComputedStyle(c).overflow !== 'visible') res.push(`cut text: ${c.textContent.trim().slice(0, 30)}`);
        for (let j = i + 1; j < seen.length; j++) { const b = seen[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || (over && Boolean(a.e.closest('.screen')) !== Boolean(b.e.closest('.screen')))) continue; const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (x > 3 && y > 3) res.push(`${a.n} over ${b.n} ${Math.round(x)}x${Math.round(y)}`); }
      }
      return [...new Set(res)];
    });
    if (found.length) console.log(`LOOK  ${tag} ${name}: ${found.slice(0, 9).join(' | ')}`);
  };
  const me = () => ev(() => { const g = window.game, v = g.sim.view, b = v.battle, p = v.player.pose; return { state: g.parts.state.state, mode: b.me.mode, t: b.seconds, x: p.x, y: p.y, z: p.z, yaw: g.rig.yaw, gun: v.player.gun, health: b.me.health, mag: b.me.bag.guns[0]?.mag ?? -1, slot: b.me.bag.slot, items: b.me.bag.items.map((i) => `${i.id}:${i.count}`).join(), near: b.near.length, screen: document.querySelector('.screens .screen')?.className ?? '' }; });

  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=${q}`); check('title', await inState('MENU', 60000)); await wait(900);
  await press(`.langs [lang=${lang}]`); await look('00_title');
  // A story save made before the battle.
  await ev(async () => { window.bus = await import('/src/core/bus.ts'); window.bus.intents.emit('newGame', { difficulty: 'normal' }); }); await inState('PLAYING'); await wait(800);
  await ev(() => { window.game.sim.world.dialogue.stop(); window.bus.intents.emit('pause', {}); }); await wait(300); await ev(() => { window.bus.intents.emit('saveGame', { slot: 1 }); window.bus.intents.emit('quitToMenu', {}); }); await inState('MENU'); await wait(700);
  const saves = () => ev(() => JSON.stringify(Object.entries({ ...localStorage }).filter(([k]) => /save|slot/i.test(k)).sort())), before = await saves(); check('there is a story save', before.length > 50, `${before.length} characters`);
  await look('01_title_save'); await press('.btn-battle'); await look('02_setup'); await press('.battle-setup .board-foot button');
  check('start by button', await inState('PLAYING')); await wait(1200); await look('03_plane');
  const pause = async (name) => { if (touch) await press('.t-m-pause'); else await key('Escape'); await wait(400); const a = await me(); await wait(500); const b = await me(); check(`pause ${name}`, a.state === 'PAUSED' && a.t === b.t, a.state); await look(`p_${name}`); if (touch) await press('.pause .planks button'); else await key('Escape'); await wait(400); const c = await me(); check(`resume ${name}`, c.state === 'PLAYING' && c.mode === a.mode, `${c.state} ${c.mode}`); };
  await pause('plane');
  await until(() => window.game.sim.view.battle.seconds > 11); if (touch) await press('.air-go'); else await key('Space'); await wait(500); let a = await me(); check('jumps', a.mode === 'fall', a.mode); await look('04_fall');
  const stick = [w * 0.16, h * 0.7]; if (touch) { await down(1, ...stick); await move(1, stick[0], stick[1] - 60); } else await page.keyboard.down('KeyW');
  // The speed of the aeroplane has to wear off first, so only the way after that counts, and only along the view.
  await wait(1700); a = await me(); await wait(900); let b = await me(); const along = (b.x - a.x) * Math.sin(b.yaw) + (b.z - a.z) * Math.cos(b.yaw); check('steers in the air', along > 6, `${along.toFixed(0)} m`); if (touch) await up(1); else await page.keyboard.up('KeyW');
  if (touch) await press('.air-go'); else await key('Space'); await wait(700); check('opens the parachute', (await me()).mode === 'chute', (await me()).mode); await look('05_chute'); await pause('air');
  await ev(() => { const g = window.game; for (let i = 0; i < 60 * 60 && g.sim.view.battle.me.mode === 'chute' && g.sim.view.battle.me.altitude > 12; i++) g.sim.step(g.parts.input.sample(g.rig.yaw, g.rig.pitch)); });
  check('lands', await until(() => window.game.sim.view.battle.me.mode === 'ground', 20000)); await wait(700); await look('06_landed');
  // Beside a gun, and nobody who disturbs the measuring.
  const at = await ev(() => { const m = window.game.sim.match; window.think = m.bots; m.bots = { hear() {}, step() { for (const f of m.fighters) if (f.bot) { const c = f.cmd; c.moveX = c.moveY = 0; c.fire = c.jump = c.sprint = false; } } }; const p = m.me.view.pose, l = [...m.loot.near(p.x, p.y, p.z, 4000)].filter((l) => ['rifle', 'smg', 'carbine'].includes(l.item)).find((l) => { for (let i = 0; i < 8; i++) { const x = l.x + Math.sin(i * 0.785) * 1.2, z = l.z + Math.cos(i * 0.785) * 1.2; if (Math.abs(l.y - m.city.groundHeight(x, z)) < 0.3 && !m.collision.resolveCircle(x, z, l.y, 0.35, 1.7, false, { x: 0, z: 0, nx: 0, nz: 0, depth: 0 })) { m.body.place(m.me, x, m.city.groundHeight(x, z), z, i * 0.785 + 3.14); window.game.rig.yaw = i * 0.785 + 3.14; return true; } } return false; }); return l?.item ?? null; });
  await wait(700); a = await me(); await look('07_loot'); if (touch) await press('.loot'); else await key('KeyE'); await wait(500); b = await me(); check('takes loot', b.items !== a.items || b.mag !== a.mag || b.gun !== a.gun, `${at}: ${a.near} near, ${a.items} -> ${b.items} ${b.gun}`);
  for (let i = 0; i < 6 && (await ev(() => !window.game.sim.match.me.bag.guns[0])); i++) { if (touch) await press('.loot').catch(() => {}); else await key('KeyE'); await wait(250); }
  check('has a gun from the ground', await ev(() => window.game.sim.match.me.bag.guns[0] !== null));
  await ev(() => { const v = window.game.sim.match.me.bag; if (!v.guns[0]) v.add('rifle', 1); v.add('pack2', 1); v.add('vest2', 1); v.add('helmet1', 1); for (const id of ['ammo_heavy', 'ammo_light']) v.add(id, 60); v.add('frag', 1); v.add('smoke', 1); v.add('stun', 1); v.add('bandage', 3); v.add('first_aid', 1); v.add('chai', 1); });
  if (touch) { for (let i = 0; i < 3 && (await me()).slot !== 0; i++) await press('.in-hand'); } else await key('Digit1'); await wait(700);
  if (!touch) { await page.mouse.click(w / 2, h / 2); await wait(400); }
  if (touch) await press('.t-reload'); else await key('KeyR'); await wait(600); await look('08_reload'); await wait(2800); a = await me(); check('is loaded', a.mag > 0, `${a.gun} ${a.mag}`);
  if (touch) { const p = await mid('.t-fire'); await down(2, ...p); await wait(500); await look('09_fire'); await up(2); } else { await page.mouse.down(); await wait(500); await look('09_fire'); await page.mouse.up(); } b = await me(); check('shoots', b.mag < a.mag, `${a.mag} -> ${b.mag}`);
  if (touch) { const y0 = (await me()).yaw; await down(2, w * 0.6, h * 0.45); for (let i = 1; i <= 8; i++) { await move(2, w * 0.6 + i * 10, h * 0.45); await wait(16); } await up(2); check('finger turns the view', Math.abs((await me()).yaw - y0) > 0.15); }
  if (touch) await press('.t-aim'); else await page.mouse.down({ button: 'right' }); await wait(500); check('aims', await ev(() => window.game.sim.view.battle.me.ads)); await look('10_aim'); if (touch) await press('.t-aim'); else await page.mouse.up({ button: 'right' });
  if (touch) await press('.t-reload'); else await key('KeyR'); await wait(3500); b = await me(); check('reloads', b.mag >= a.mag, `${b.mag}`);
  // The same key again takes the next kind.
  for (let i = 0; i < 3; i++) { const all = () => ev(() => { const g = window.game.sim.match.me.bag; return { id: g.throwId, n: g.count('frag') + g.count('smoke') + g.count('stun') }; }); await ev(() => { window.game.rig.pitch = 0.1; }); if (touch) await press('.t-throw'); else await key('Digit5'); await wait(700); const had = await all(); if (touch) { const p = await mid('.t-fire'); await down(2, ...p); await wait(150); await up(2); } else { await page.mouse.down(); await wait(150); await page.mouse.up(); } await wait(1100); const now = await all(); check(`throws ${had.id}`, now.n === had.n - 1, `${had.n} -> ${now.n}`); if (had.id === 'smoke') { await wait(3500); await look('11_smoke'); } }
  await ev(() => { const m = window.game.sim.match.me; m.health = 35; m.stunned = 0; }); await wait(300); if (touch) await press('.t-heal'); else await key('KeyH'); await wait(700); check('heals', await ev(() => window.game.sim.view.battle.me.using !== null)); await look('12_heal'); await pause('heal'); await until(() => window.game.sim.view.battle.me.using === null, 12000); check('healing works', (await me()).health > 36, `${(await me()).health}`);
  if (touch) await press('.t-m-bag'); else await key('Tab'); await wait(400); check('bag opens', /bt-bag/.test((await me()).screen)); await look('13_bag'); a = await me(); await press('.bag-pack button >> nth=0').catch((e) => check('a button in the bag', false, e.message.slice(0, 80))); await wait(400); if (touch) await press('.bag-close'); else await key('Tab'); await wait(300); check('bag closes', (await me()).screen === '', (await me()).screen);
  if (touch) await press('.t-m-comms'); else await key('KeyT'); await wait(400); check('messages open', /bt-comms/.test((await me()).screen)); await look('14_comms'); if (touch) await press('.petal.p0'); else await key('Digit1'); await wait(500); check('message sent', await ev(() => window.game.sim.view.markers.length === 1)); await look('15_said');
  if (touch) await press('.radar'); else await key('KeyM'); await wait(500); check('map opens', (await me()).screen !== '', (await me()).screen); await look('16_map'); if (touch) await press('.btn-back, .bigmap button, .screens button'); else await key('KeyM'); await wait(400); check('map closes', (await me()).screen === '', (await me()).screen);
  await ev(() => window.dispatchEvent(new Event('blur'))); await wait(300); check('losing the window lets go of keys', await ev(() => !window.game.parts.input.sample(0, 0).battle.fire));
  await page.setViewportSize({ width: h, height: w }); await wait(700); await look('17_turned'); await page.setViewportSize({ width: w, height: h }); await wait(600); check('view follows the screen', await ev(() => Math.abs(window.game.rig.camera.aspect - innerWidth / innerHeight) < 0.01));
  // Put out while the bag is open.
  if (touch) await press('.t-m-bag'); else await key('Tab'); await wait(300); await ev(() => { const m = window.game.sim.match, f = m.fighters.find((f) => f.bot && f.mode !== 'out'); m.bots = window.think; if (f.mode !== 'ground') { const p = m.me.view.pose; m.body.place(f, p.x + 6, p.y, p.z, 0); } m.combat.hurt(m.me, 500, 'rifle', f); }); await wait(700); check('out: the bag closes', !/bt-bag/.test((await me()).screen), (await me()).screen); await look('18_out');
  check('result appears', await until(() => document.querySelector('.bt-result'), 6000)); await wait(500); await look('19_result'); await press('.result-board .actions button:nth-child(2)'); await wait(700); check('watching', await ev(() => window.game.sim.view.battle.watching !== null && !document.querySelector('.bt-result'))); await look('20_watch');
  const w0 = await ev(() => window.game.sim.view.battle.watching); if (touch) await press('.watch button'); else await key('Space'); await wait(400); check('watches the next', (await ev(() => window.game.sim.view.battle.watching)) !== w0);
  if (!touch) { await key('Escape'); await wait(400); check('pause while watching', (await me()).state === 'PAUSED'); await key('Escape'); await wait(400); check('resume while watching', (await me()).state === 'PLAYING'); await key('Tab'); } else await press('.watch button >> nth=1'); await wait(400);
  await press('.result-board .actions button:nth-child(1)'); check('plays again', await until(() => window.game.parts.state.state === 'PLAYING' && window.game.sim.view.battle?.seconds < 20 && window.game.sim.view.battle.me.mode === 'plane', 30000)); await wait(600);
  // The last circle, and winning.
  await ev(() => { const g = window.game, m = g.sim.match; m.combat.hurt = ((f) => (who, ...r) => { if (who !== m.me) f(who, ...r); })(m.combat.hurt.bind(m.combat)); for (let i = 0; i < 60 * 900 && m.zone.view.white; i++) { const c = m.me.view.pose, z = m.zone.view; if (m.me.mode === 'ground' && i % 120 === 0 && z.phase >= 5) m.body.place(m.me, z.blue.x, m.city.groundHeight(z.blue.x, z.blue.z), z.blue.z, 0); g.sim.step(g.parts.input.sample(g.rig.yaw, g.rig.pitch)); if (g.sim.view.battle.result) break; } });
  await wait(500); await look('21_last'); await ev(() => { const g = window.game, m = g.sim.match; for (const f of m.fighters) if (f.bot && f.mode !== 'out') { f.view.pose.x += 0; m.out(f, m.me, 'rifle', false); } });
  check('winning shows the board', await until(() => document.querySelector('.bt-result.won'), 8000)); await wait(500); await look('22_won');
  await press('.result-board .actions button:last-child'); check('to the menu', await inState('MENU', 15000)); await wait(700); await look('23_menu');
  check('the story save is unchanged', (await saves()) === before); await press('.planks button >> nth=0'); check('continues the story', await inState('PLAYING')); await wait(1500); check('it is the story', await ev(() => !window.game.sim.view.battle && window.game.sim.view.npcs.length > 3)); await look('24_story');
} catch (e) { check('test ran to the end', false, e.stack.slice(0, 700)); if (out) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: `${out}/${tag}_crash.jpg` }).catch(() => {}); } finally { await browser.close(); await server.close(); }
check('no console errors', !errors.length, [...new Set(errors)].slice(0, 5).join(' | ')); console.log(bad ? `${tag}: ${bad} failed` : `${tag}: all passed`); process.exit(bad ? 1 : 0);
