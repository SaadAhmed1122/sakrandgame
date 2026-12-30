// Rules of AGENTS.md that a machine can check, for all files in git: node scripts/tools/check_rules.mjs
import { execFileSync } from 'node:child_process'; import { readFileSync, statSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && !f.startsWith('archive/')), bad = [];
const PRIVATE_FILES = /(^|\/)(wrangler\.(jsonc?|toml)|\.dev\.vars.*|\.env(\..*)?|id_(rsa|ed25519)|.*\.(pem|p12|keystore)|settings\.local\.json)$|^public\/_headers$/;
const LEFTOVERS = /\.blend\d$|__pycache__|\.np[yz]$|\.DS_Store$/;
const SECRETS = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\b(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}/, 'a GitHub key'], [/\bsk-[A-Za-z0-9_-]{24,}/, 'an API key'], [/\bAKIA[0-9A-Z]{16}\b/, 'an Amazon key'], [/\/Users\/[a-z][\w.-]+\/|\/home\/(?!runner)[a-z][\w.-]+\/|C:\\+Users\\+\w/, 'a folder of a private computer']];
const NO_THREE = /^src\/(core|engine|gameplay)\/|^src\/world\/(cityData|colliders)\.ts$/;
const TEXT = /\.(ts|mjs|js|py|sh|json|jsonc|md|txt|html|css|ya?ml)$/;
for (const f of files) {
  if (PRIVATE_FILES.test(f)) bad.push([f, 'private settings must not be in the project']);
  if (LEFTOVERS.test(f)) bad.push([f, 'a leftover file of a program']);
  const size = statSync(f).size; if (size > 25e6) bad.push([f, `is ${(size / 1e6).toFixed(0)} MB; Cloudflare takes 25 MB at most`]);
  if (!TEXT.test(f) || size > 5e6) continue;
  const text = readFileSync(f, 'utf8');
  for (const [pattern, what] of SECRETS) if (pattern.test(text)) bad.push([f, `contains ${what}`]);
  if (f.startsWith('src/') && f.endsWith('.ts')) {
    if (text.split('\n').length > 401) bad.push([f, 'is longer than 400 lines']);
    if (NO_THREE.test(f) && /from ['"]three/.test(text)) bad.push([f, 'must not use Three.js (docs/ARCHITECTURE.md)']);
  }
}
for (const [f, why] of bad) console.log(process.env.GITHUB_ACTIONS ? `::error file=${f}::${f} ${why}` : `${f}: ${why}`);
console.log(bad.length ? `${bad.length} problem(s)` : `${files.length} files follow the rules`); process.exit(bad.length ? 1 : 0);
