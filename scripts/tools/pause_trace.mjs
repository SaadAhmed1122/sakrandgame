// Presses Escape in the real game and prints each state change with its caller: node scripts/tools/pause_trace.mjs
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 5240, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let ok = true;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`${server.resolvedUrls.local[0]}?dev&q=medium`);
  await page.waitForFunction('window.game', null, { timeout: 60000 });
  await page.evaluate(async () => {
    const m = await import('/src/core/bus.ts'); window.log = [];
    m.events.on('stateChanged', (e) => window.log.push(`${e.to} ${Math.round(performance.now())} ${(new Error().stack || '').split('\n').slice(3, 11).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ')}`));
    m.intents.emit('newGame', { difficulty: 'normal' });
  });
  await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 });
  await page.waitForTimeout(3000); await page.evaluate(() => { window.log.length = 0; });
  for (const want of ['PAUSED', 'PLAYING', 'PAUSED', 'PLAYING']) {
    await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
    const got = await page.evaluate(() => window.game.parts.state.state); ok &&= got === want;
    console.log(`Esc: want ${want}, got ${got}`);
  }
  if (!ok) console.log((await page.evaluate(() => window.log)).join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
