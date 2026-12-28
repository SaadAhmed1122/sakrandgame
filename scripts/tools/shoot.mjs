// Screenshots of the static city: node scripts/tools/shoot.mjs <outdir> [quality] [view,view] [WxH]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const [out, q = 'high', only = '', size = '1600x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const V = {
  bus_stop: [-1530, 455, 2.6, -1505, 480, 2.5], station_road: [72, 72, 2, 77, 120, 2.6], station_road_n: [79, 150, 1.8, 74, 95, 2.4], bazaar: [22, 205, 1.8, 22, 160, 2.4], khanzada: [-63, 215, 1.8, -60, 260, 2.4],
  dargah: [-1450, 1415, 4, -1425, 1360, 7], station: [30, 470, 3, 66, 425, 4], highway: [-1640, 700, 3, -1700, 860, 2.5], flyover: [-2140, 1690, 10, -2270, 1905, 4], mill: [1815, -2650, 5, 1790, -2540, 12],
  fields: [900, 1100, 3, 1100, 1250, 1], aerial: [-350, -350, 170, 60, 260, 0], street: [-110, 480, 1.8, -120, 440, 2.5], night_road: [72, 72, 2, 77, 120, 2.6, 1],
  lm_bus: [-1533, 452, 6, -1504, 478, 4],
  lm_station: [72, 459, 6, 63, 417, 4],
  lm_university: [517, -448, 14, 591, -421, 4],
  lm_hospital: [469, 127, 8, 495, 83, 4],
  lm_mosque: [-487, 570, 6, -483, 607, 4],
  lm_fuel: [-2604, 2106, 6, -2590, 2145, 4],
  lm_white: [-1589, 677, 5, -1562, 699, 4],
  lm_dargah: [-1458, 1407, 9, -1421, 1368, 4],
  lm_kiln: [-2249, -653, 9, -2289, -694, 3],
  lm_fruit: [398, 944, 7, 419, 904, 3],
  lm_cricket: [-561, 450, 12, -600, 396, 3],
  lm_flour: [198, 1607, 10, 138, 1595, 3],
  lm_grid: [-1017, 857, 7, -998, 898, 3],
  lm_home: [60, 286, 5, 54, 319, 3],
  main_road: [-47.8, 100.4, 5, -20, 160, 1],
};
const server = await createServer({ server: { port: 5199, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() !== 'debug') console.log(`[${m.type()}]`, m.text().slice(0, 1500)); }); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${server.resolvedUrls.local[0]}viewer.html?q=${q}`);
await page.waitForFunction('window.ready', null, { timeout: 60000 });
for (const [n, v] of Object.entries(V)) { if (only && !only.split(',').includes(n)) continue; const r = await page.evaluate((a) => window.api.view(...a), v); await page.screenshot({ path: `${out}/${n}.png` }); console.log(n, JSON.stringify(r)); }
if (!only || only.includes('parade')) for (const n of [0, 1]) { const r = await page.evaluate((k) => window.api.parade(900, 1100, 1100, 1250, k), n); await page.screenshot({ path: `${out}/parade${n}.png` }); console.log('parade', JSON.stringify(r)); }
await browser.close(); await server.close();
