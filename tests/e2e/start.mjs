// The first start on a bad line: node tests/e2e/start.mjs [shots dir]
// The menu opens before the town has arrived, a choice made there is kept, lost files are fetched again, and a dead line gives a clear message.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const out = process.argv[2], server = await createServer({ server: { port: 5270, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };
const url = `${server.resolvedUrls.local[0]}?dev&q=low`, view = { viewport: { width: 836, height: 386 } };
/** Notes every value of the loading bar and every screen, from the first moment on. */
const watch = () => {
  window.seen = { bar: [], screens: [] };
  new MutationObserver(() => {
    const bar = document.querySelector('.loading-bar')?.getAttribute('aria-valuenow'), screen = document.querySelector('.loading') ? 'loading' : document.querySelector('.title') ? 'title' : 'none', { bar: b, screens: s } = window.seen;
    if (bar && b.at(-1) !== +bar) b.push(+bar);
    if (s.at(-1) !== screen) s.push(screen);
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-valuenow'] });
};
const playing = (page, ms = 40000) => page.waitForFunction("window.game?.parts.state.state === 'PLAYING'", null, { timeout: ms }).then(() => true, () => false);
const rising = (l) => l.every((v, i) => !i || v >= l[i - 1]);

async function slowLine() {
  const page = await (await browser.newContext(view)).newPage(), errors = []; let held = [], hold = true, drops = 2, near = 0;
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const order = []; page.on('request', (r) => order.push(r.url()));
  await page.addInitScript(watch);
  await page.route('**/assets/kit.bin*', (r) => { if (hold) held.push(r); else void r.continue(); });
  await page.route('**/assets/landmarks.bin*', (r) => (drops-- > 0 ? r.abort('connectionreset') : r.continue()));
  await page.route('**/assets/landmarks_near.bin*', (r) => { near++; return r.abort('connectionreset'); });
  const release = () => { hold = false; for (const r of held) void r.continue(); held = []; };
  const shot = (n) => (out ? page.screenshot({ path: `${out}/${n}.png` }) : null);

  await page.goto(url, { waitUntil: 'commit' });
  const start = page.locator('.title button').first(); await start.waitFor({ timeout: 30000 });
  check('the menu opens before the town is there', await page.evaluate('window.game === undefined')); await page.waitForTimeout(900); await shot('s1_menu');
  await page.getByRole('button', { name: 'New game' }).click(); await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.loading').waitFor({ timeout: 5000 }); await page.waitForTimeout(6000); await shot('s2_waiting');
  const photo = order.findIndex((u) => u.includes('/photos/')), town = order.findIndex((u) => /\.bin|tex512/.test(u));
  check('the photo of the loading screen comes before the town', photo >= 0 && photo < town && (await page.evaluate("document.querySelector('.loading-photo img').naturalWidth > 0")), `${photo} before ${town}`);
  const bar = await page.evaluate('window.seen.bar.at(-1)');
  check('the loading screen waits with true progress', bar > 20 && bar <= 65, `${bar}%`);
  release(); check('the game begins by itself', await playing(page));
  const seen = await page.evaluate('window.seen');
  check('the bar never runs back', rising(seen.bar), seen.bar.join(' '));
  check('the menu does not come back in between', seen.screens.filter((s) => s === 'loading').length === 1 && seen.screens.indexOf('title', seen.screens.indexOf('loading')) < 0, seen.screens.join(' > '));
  check('lost files were fetched again', drops < 0);
  await page.waitForTimeout(9000); await shot('s3_playing');
  check('the game goes on without the detailed landmarks', near === 4 && (await page.evaluate("window.game.parts.state.state === 'PLAYING' && window.game.parts.world.city.rough.length > 0")), `${near} tries`);
  check('the picture is visible', await page.evaluate("getComputedStyle(document.querySelector('#stage canvas')).opacity === '1'"));

  const money = await page.evaluate(() => { const g = window.game; g.sim.world.economy.earn(1234); g.save(0); return g.sim.world.economy.money ?? null; });
  hold = true; await page.goto(url, { waitUntil: 'commit' });
  const more = page.getByRole('button', { name: /^Continue/ }).first(); await more.waitFor({ timeout: 30000 }); await more.click(); await page.locator('.loading').waitFor({ timeout: 5000 });
  release(); check('a saved game chosen early is loaded', (await playing(page)) && (await page.evaluate(() => window.game.sim.world.economy.money ?? null)) === money, `Rs ${money}`);
  check('no errors in the page', !errors.length, errors.join(' | '));
}

async function deadLine() {
  const page = await (await browser.newContext(view)).newPage();
  await page.route('**/assets/vehicles.bin*', (r) => r.abort('connectionreset'));
  await page.goto(url, { waitUntil: 'commit' }); const box = page.locator('#boot.trouble');
  const shown = await box.waitFor({ timeout: 50000 }).then(() => true, () => false);
  check('a dead line gives a message in three languages', shown && (await box.locator('p').count()) === 3); if (out) await page.screenshot({ path: `${out}/s4_trouble.png` });
}

const done = await Promise.allSettled([slowLine(), deadLine()]);
for (const r of done) if (r.status === 'rejected') check('the test runs to its end', false, String(r.reason).slice(0, 400));
await browser.close(); await server.close(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
