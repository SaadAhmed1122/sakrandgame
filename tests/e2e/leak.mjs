// Restarts the game many times and prints what the graphics card holds: node tests/e2e/leak.mjs [cycles]
import { chromium } from 'playwright-core'; import { createServer } from 'vite';
const n = Number(process.argv[2] ?? 14), server = await createServer({ server: { port: 5330, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); await page.goto(`${server.resolvedUrls.local[0]}?dev&q=medium`); await page.waitForFunction('window.game', null, { timeout: 60000 });
const rows = await page.evaluate(async (n) => {
  const { intents } = await import('/src/core/bus.ts'), g = window.game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (s) => { while (g.parts.state.state !== s) await wait(50); }, rows = [];
  // Everything the game can draw is uploaded once first, so later growth can only be a leak.
  const scene = g.parts.world.scene, seen = new Set(); let all = 0; scene.traverse((o) => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); all++; } });
  for (let i = 0; i < n; i++) { intents.emit('newGame', { difficulty: 'normal' }); await until('PLAYING'); await wait(1500); intents.emit('pause', {}); intents.emit('quitToMenu', {}); await until('MENU'); let now = 0; const s = new Set(); scene.traverse((o) => { if (o.geometry && !s.has(o.geometry)) { s.add(o.geometry); now++; } }); window.gc?.(); rows.push({ gpu: g.parts.renderer.info.memory.geometries, inScene: now, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), nodes: document.querySelectorAll('*').length }); }
  return { all, rows };
}, n);
console.log('geometries in the scene at start', rows.all); rows.rows.forEach((r, i) => console.log(i + 1, JSON.stringify(r))); await browser.close(); process.exit(0);
