// Smoke test of the finished build in dist/: node tests/e2e/dist.mjs
import { chromium } from 'playwright-core'; import { preview } from 'vite';
const server = await preview({ preview: { port: 5320, strictPort: false }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), bad = []; let bytes = 0;
page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); }); page.on('requestfinished', async (r) => { bytes += (await r.sizes().catch(() => ({ responseBodySize: 0 }))).responseBodySize; });
const SLOW = process.platform !== 'darwin'; // build servers draw without a graphics card
let ok = false; const t0 = Date.now(); let menu = 0;
try { await page.goto(`${server.resolvedUrls.local[0]}?dev${SLOW ? '&q=low' : ''}`); await page.waitForFunction("window.game?.parts.state.state === 'MENU'", null, { timeout: SLOW ? 180000 : 30000 }); menu = Date.now() - t0; await page.getByRole('button', { name: /new game/i }).click(); await page.getByRole('button', { name: /start/i }).click(); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: SLOW ? 180000 : 30000 }); await page.waitForTimeout(1500); ok = true; } catch (e) { bad.push(e.message.slice(0, 300)); }
console.log(ok && !bad.length ? 'PASS' : 'FAIL', `dist: menu after ${menu} ms, ${(bytes / 1e6).toFixed(1)} MB downloaded`, bad.slice(0, 5).join(' | ')); await browser.close(); process.exit(ok && !bad.length ? 0 : 1);
