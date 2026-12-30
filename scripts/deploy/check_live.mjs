// Is the build in dist/ what players get? node scripts/deploy/check_live.mjs <address>
import { readFileSync } from 'node:fs';
const site = process.argv[2]; if (!site) throw new Error('Give the address of the game.');
const files = [...readFileSync('dist/index.html', 'utf8').matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (!files.length) throw new Error('No program files found in dist/index.html.');
const live = async () => {
  const page = await fetch(new URL(`/?check=${Date.now()}`, site)); if (!page.ok) return `the page answers ${page.status}`;
  const html = await page.text(), missing = files.find((f) => !html.includes(f)); if (missing) return `the page is still the old one, without ${missing}`;
  for (const f of files) { const r = await fetch(new URL(f, site)); if (!r.ok) return `${f} answers ${r.status}`; }
  return null;
};
let problem = '';
for (let i = 0; i < 12; i++) {
  problem = await live().catch((e) => String(e)); if (!problem) { console.log(`Live: ${files.join(', ')}`); process.exit(0); }
  await new Promise((ok) => setTimeout(ok, 10_000));
}
console.error(`Not live after two minutes: ${problem}`); process.exit(1);
