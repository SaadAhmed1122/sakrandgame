// Bakes every clip into rows of bone matrices (half floats), so people can be drawn with instancing.
import { writeFileSync } from 'node:fs';
import { markFace, measureFace } from './face_codes.mjs';

const FPS = 20;
const LOOPS = new Set(['idle', 'idle_w', 'idle_folded', 'walk', 'walk_w', 'run', 'sprint', 'fall', 'crouch_idle', 'crouch_walk', 'talk', 'sit', 'drive', 'ride', 'wave', 'listen', 'explain', 'sit_talk', 'carry', 'carry_walk', 'bat_wait',
  'gun_idle', 'gun_walk', 'gun_run', 'gun_sprint', 'gun_aim', 'gun_aim_walk', 'gun_crouch', 'gun_crouch_walk', 'heal', 'skydive', 'chute']);

export async function buildCharacters(k) {
  const animDoc = await k.io.read(`${k.MODELS}CHAR_anims.glb`), root = animDoc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), names = joints.map((j) => j.getName());
  const rows = [], clips = {};
  for (const anim of root.listAnimations()) {
    const tracks = new Map();
    let seconds = 0;
    for (const ch of anim.listChannels()) {
      const s = ch.getSampler(), times = s.getInput().getArray(); seconds = Math.max(seconds, times[times.length - 1]);
      const t = tracks.get(ch.getTargetNode()) ?? {}; t[ch.getTargetPath()] = { times, out: s.getOutput(), step: s.getInterpolation() === 'STEP' }; tracks.set(ch.getTargetNode(), t);
    }
    const frames = Math.max(2, Math.round(seconds * FPS) + 1), loop = LOOPS.has(anim.getName());
    clips[anim.getName()] = { row: rows.length, frames, fps: (frames - 1) / seconds, seconds, loop };
    for (let f = 0; f < frames; f++) rows.push(pose(joints, tracks, (f / (frames - 1)) * seconds, k));
  }
  const ibm = inverseBinds(skin);
  const data = new Uint16Array(rows.length * joints.length * 12);
  rows.forEach((world, r) => joints.forEach((_, j) => {
    const m = mul(world[j], ibm[j]);
    // Three texels per bone: the rows of a 3x4 matrix.
    for (let i = 0; i < 3; i++) for (let c = 0; c < 4; c++) data[(r * joints.length + j) * 12 + i * 4 + c] = half(m[c * 4 + i]);
  }));
  writeFileSync(`${k.OUT}bones.bin`, Buffer.from(data.buffer));
  k.manifest.characters.base = { clips, bones: joints.length, rows: rows.length, boneNames: names };
  for (const f of k.files.filter((n) => n.startsWith('CHAR_') && n !== 'CHAR_anims.glb')) await character(f, names, ibm, k);
}

async function character(file, names, ibm, k) {
  const id = file.slice(0, -4), doc = await k.io.read(k.MODELS + file), skin = doc.getRoot().listSkins()[0];
  const remap = skin.listJoints().map((j) => names.indexOf(j.getName()));
  if (remap.includes(-1)) throw new Error(`${file}: bones differ from CHAR_anims.glb`);
  const own = inverseBinds(skin);
  // Bodies differ in height: move vertices onto the shared skeleton and keep the height as an instance scale.
  const fit = own.map((m, i) => mul(invertAffine(ibm[remap[i]]), m)), head = names.indexOf('Head');
  const scale = invertAffine(own[remap.indexOf(head)])[13] / invertAffine(ibm[head])[13];
  (k.manifest.characters.scale ??= {})[id.slice(5)] = +scale.toFixed(4);
  let face = null;
  // The full model first: the simpler ones use its measurements.
  for (const node of doc.getRoot().listNodes().sort((a, b) => a.getName().localeCompare(b.getName()))) {
    if (!node.getMesh()) continue;
    const g = k.empty(), lod = /_LOD\d/.exec(node.getName())?.[0] ?? '';
    k.collect(node, g, k.spec.materials, k.IDENT, true); // skinned vertices ignore their node transform in glTF
    for (let i = 0; i < g.pos.length / 3; i++) {
      const p = g.pos.slice(i * 3, i * 3 + 3), q = [0, 0, 0];
      let sum = 0;
      for (let b = 0; b < 4; b++) { const w = g.weights[i * 4 + b], m = fit[g.joints[i * 4 + b]]; if (!w) continue; sum += w; for (let r = 0; r < 3; r++) q[r] += w * (m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); }
      for (let r = 0; r < 3; r++) g.pos[i * 3 + r] = q[r] / (sum || 1);
    }
    g.joints = g.joints.map((j) => remap[j]);
    if (lod === '') try { face = measureFace(g); } catch (e) { throw new Error(`${file}: ${e.message}`); }
    if (lod === '' || lod === '_LOD0') markFace(g, face, head);
    k.pack(id + lod, g, 'characters');
  }
}

const inverseBinds = (skin) => { const a = skin.getInverseBindMatrices(); return skin.listJoints().map((_, i) => a.getElement(i, [])); };

function pose(joints, tracks, time, k) {
  const cache = new Map();
  const world = (n) => {
    if (cache.has(n)) return cache.get(n);
    const t = tracks.get(n), m = compose(t?.translation ? sample(t.translation, time) : n.getTranslation(), t?.rotation ? sample(t.rotation, time, true) : n.getRotation(), t?.scale ? sample(t.scale, time) : n.getScale());
    const p = n.getParentNode(), w = p ? mul(world(p), m) : m; cache.set(n, w); return w;
  };
  return joints.map(world);
}

function sample({ times, out, step }, t, quat = false) {
  let i = 0; while (i < times.length - 2 && times[i + 1] <= t) i++;
  const a = out.getElement(i, []), b = out.getElement(Math.min(i + 1, times.length - 1), []), d = (times[i + 1] ?? times[i]) - times[i], f = step || d <= 0 ? 0 : Math.min(1, Math.max(0, (t - times[i]) / d));
  const s = quat && a.reduce((q, v, j) => q + v * b[j], 0) < 0 ? -1 : 1, r = a.map((v, j) => v + (b[j] * s - v) * f);
  if (!quat) return r;
  const l = Math.hypot(...r); return r.map((v) => v / l);
}
function compose(t, [x, y, z, w], s) {
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
}
function mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; }
function invertAffine(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, det = a * A + d * B + g * C || 1;
  const r = [A, B, C, 0, f * g - d * i, a * i - c * g, c * d - a * f, 0, d * h - e * g, b * g - a * h, a * e - b * d, 0].map((v) => v / det);
  return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1];
}
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function half(v) { f32[0] = v; const x = u32[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | m; }
