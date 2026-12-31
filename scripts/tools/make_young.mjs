// Builds CHAR_player_young.glb, the young man of the story, from two people of the game: head, hands and feet of the player, clothes of man_a.
// Run: node scripts/tools/make_young.mjs, then node scripts/build_assets.mjs. The face is invented, not made from a photo.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';

const MODELS = 'game/assets/models/';
/** Metres of the young man for each metre of the grown man, and how much larger his head is than that. */
const SIZE = 0.975, HEAD = 1.035;
const SKIN = { M_PersonSkin: 'M_YoungSkin', M_PersonHair: 'M_YoungHair', M_PersonEye: 'M_YoungEye' };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${MODELS}CHAR_man_a.glb`), man = await io.read(`${MODELS}CHAR_player.glb`);
const root = doc.getRoot(), skin = root.listSkins()[0], names = skin.listJoints().map((j) => j.getName()), bind = binds(skin);
const from = man.getRoot().listSkins()[0], fromBind = binds(from), order = from.listJoints().map((j) => names.indexOf(j.getName()));
if (order.includes(-1)) throw new Error('The two people have different bones');
const fit = fromBind.map((m, i) => mul(inverse(bind[order[i]]), m));
const bone = (n) => inverse(bind[names.indexOf(n)]).slice(12, 15), neck = bone('Head');

const map = mergeDocuments(doc, man);
for (const own of man.getRoot().listNodes()) {
  const lod = own.getName(), target = root.listNodes().find((n) => n.getName() === lod && n.getMesh() && n !== map.get(own));
  if (!own.getMesh() || !target) continue;
  const mesh = target.getMesh();
  for (const p of mesh.listPrimitives()) if (/^M_Crowd/.test(p.getMaterial().getName())) mesh.removePrimitive(p);
  for (const p of own.getMesh().listPrimitives()) {
    const name = SKIN[p.getMaterial().getName()];
    if (!name) continue;
    const q = map.get(p);
    q.getMaterial().setName(name); toSkeleton(q); mesh.addPrimitive(q);
  }
}
for (const n of root.listNodes()) if (n.getMesh() && /_LOD2$/.test(n.getName())) n.dispose();   // the crowd model of far men, not his
const keep = new Set(root.listNodes().filter((n) => n.getMesh() && n.getSkin() === skin).map((n) => n.getMesh()));
for (const n of root.listNodes()) if (n.getMesh() && !keep.has(n.getMesh())) n.setMesh(null);
const done = new Set();
for (const mesh of keep) for (const p of mesh.listPrimitives()) { const a = p.getAttribute('POSITION'); if (!done.has(a)) { done.add(a); shape(p); } }
smaller();
for (const s of root.listScenes().slice(1)) s.dispose();
for (const s of root.listSkins()) if (s !== skin) s.dispose();
await doc.transform(prune({ keepLeaves: true, keepAttributes: true }), unpartition());
for (const p of root.listNodes()) if (p.getMesh()) console.log(p.getName(), p.getMesh().listPrimitives().map((q) => `${q.getMaterial().getName()} ${q.getIndices().getCount() / 3}`).join(', '));
await io.write(`${MODELS}CHAR_player_young.glb`, doc);

/** Moves the player's skin onto the bones of man_a. */
function toSkeleton(p) {
  const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
  for (let i = 0; i < P.getCount(); i++) {
    const v = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []), q = [0, 0, 0];
    let sum = 0;
    for (let b = 0; b < 4; b++) { if (!w[b]) continue; const m = fit[j[b]]; sum += w[b]; for (let r = 0; r < 3; r++) q[r] += w[b] * (m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]); }
    P.setElement(i, q.map((c) => c / (sum || 1))); J.setElement(i, j.map((k) => order[k]));
  }
}

/** From a man to one of about eighteen: slimmer body and arms, a slightly narrower jaw and nose. */
function shape(p) {
  const P = p.getAttribute('POSITION'), cloth = /^M_Suit/.test(p.getMaterial().getName());
  for (let i = 0; i < P.getCount(); i++) {
    let [x, y, z] = P.getElement(i, []);
    if (y < neck[1] - 0.02) { const s = Math.sign(x), a = Math.abs(x); x = s * (a < 0.17 ? a * 0.94 : a - 0.0102); if (y > 0.2) z *= 0.95; }
    if (!cloth) { [x, y, z] = face(x, y, z); }
    const t = smooth((y - (neck[1] - 0.06)) / 0.09) * (cloth ? 0.25 : 1), k = 1 + (HEAD - 1) * t;
    P.setElement(i, [x * k, neck[1] + (y - neck[1]) * k, neck[2] + (z - neck[2]) * k]);
  }
}

function face(x, y, z) {
  const eye = 1.607, front = smooth((z - 0.0) / 0.06);
  if (y < neck[1] - 0.02 || y > eye + 0.12) return [x, y, z];
  const jaw = smooth((eye - 0.03 - y) / 0.07);
  x *= 1 - 0.035 * jaw; y += 0.003 * jaw * front;                                             // slightly narrow jaw
  const nose = bump(x, 0.02) * bump(y - (eye - 0.035), 0.026) * smooth((z - 0.055) / 0.03);
  z -= 0.002 * nose; x *= 1 - 0.06 * nose; y += 0.001 * nose;                                // slightly finer nose
  const side = Math.sign(x) * 0.031, near = bump(x - side, 0.022) * bump(y - eye, 0.018) * front, k = 1 + 0.03 * near;
  return [side + (x - side) * k, eye + (y - eye) * k, z];                                    // slightly open eyes
}

/** Scales mesh and bones together, so the packer finds the smaller height by itself. */
function smaller() {
  for (const a of done) for (let i = 0; i < a.getCount(); i++) a.setElement(i, a.getElement(i, []).map((v) => v * SIZE));
  for (const j of skin.listJoints()) j.setTranslation(j.getTranslation().map((v) => v * SIZE));
  const m = skin.getInverseBindMatrices();
  for (let i = 0; i < m.getCount(); i++) { const e = m.getElement(i, []); for (const k of [12, 13, 14]) e[k] *= SIZE; m.setElement(i, e); }
}

function binds(s) { const a = s.getInverseBindMatrices(); return s.listJoints().map((_, i) => a.getElement(i, [])); }
function smooth(t) { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); }
function bump(d, r) { return Math.exp(-(d * d) / (2 * r * r)); }
function mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; }
function inverse(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, det = a * A + d * B + g * C;
  const r = [A, B, C, 0, f * g - d * i, a * i - c * g, c * d - a * f, 0, d * h - e * g, b * g - a * h, a * e - b * d, 0].map((v) => v / det);
  return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1];
}
