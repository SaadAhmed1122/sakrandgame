// Records a short gameplay video from the running game: node scripts/tools/record.mjs <out.mp4>
import { chromium } from 'playwright-core'; import { createServer } from 'vite'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { execFileSync } from 'node:child_process';
const out = process.argv[2], dir = mkdtempSync(`${tmpdir()}/sakrand-`), frames = [];
const server = await createServer({ server: { port: 5310, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), cdp = await page.context().newCDPSession(page); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${server.resolvedUrls.local[0]}?dev&q=high`); await page.waitForFunction('window.game', null, { timeout: 60000 }); await page.waitForTimeout(1500);
cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => { const f = `${dir}/${String(frames.length).padStart(5, '0')}.jpg`; writeFileSync(f, Buffer.from(data, 'base64')); frames.push([f, metadata.timestamp]); void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 2 });
await page.waitForTimeout(2500);
await page.evaluate(async () => { window.intents = (await import('/src/core/bus.ts')).intents; window.intents.emit('newGame', { difficulty: 'normal' }); }); await page.waitForFunction("window.game.parts.state.state === 'PLAYING'", null, { timeout: 40000 });
await page.waitForTimeout(3000); await page.keyboard.down('KeyW'); await page.waitForTimeout(2000); await page.keyboard.up('KeyW');
const drive = async (type, x, z, minutes, secs) => {
  await page.evaluate(async ([type, x, z, minutes]) => {
    const g = window.game, W = g.sim.world, { Autopilot } = await import('/src/gameplay/autopilot.ts'); void Autopilot; const { Bot } = await import('/tests/gameplay/bot.ts'), { idleInput } = await import('/src/gameplay/world.ts');
    if (W.missions.active) window.intents.emit('abortMission', {}); W.dialogue.stop(); W.wanted.clear(); if (W.player.vehicle) W.player.driving.leaveNow(); W.clock.view.minutes = minutes;
    const n = g.parts.roads.nearestOnRoad(x, z, 0); let o; const px = n.x + Math.cos(n.yaw) * 1.8, pz = n.z - Math.sin(n.yaw) * 1.8; while ((o = W.vehicles.nearest(px, pz, 0, 25))) W.vehicles.remove(o);
    W.player.teleport(px, pz, n.yaw, 0); W.player.driving.takeSeat(W.vehicles.spawn(type, px, 0, pz, n.yaw, 'parked')); g.rig.snap(n.yaw);
    const input = idleInput(), bot = new Bot({ sim: { world: W, step() {} }, input, log: [], intents: window.intents, events: { on() {} } }), far = W.places.stand(minutes > 1100 ? 'madina_center' : 'dargah');
    g.parts.input.sample = () => { input.throttle = input.brake = input.steer = 0; input.handbrake = false; bot.ticks++; bot.driveTo(`v${minutes}`, far, true); return input; };
  }, [type, x, z, minutes]); await page.waitForTimeout(secs * 1000);
};
await drive('motorbike', 72, -120, 600, 11); await drive('truck', -1640, -700, 1050, 9); await drive('sedan', 72, -120, 1260, 11);
await cdp.send('Page.stopScreencast'); await browser.close(); await server.close();
const list = frames.map(([f, t], i) => `file '${f}'\nduration ${Math.max(0.005, (frames[i + 1]?.[1] ?? t + 0.05) - t).toFixed(4)}`).join('\n'); writeFileSync(`${dir}/list.txt`, list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', out]);
console.log(frames.length, 'frames ->', out); process.exit(0);
