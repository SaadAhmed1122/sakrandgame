// Finds eyelids and lower jaw of a finished person and writes into the free fourth material byte how far each point moves:
// 1 to 120 a lid that closes (0.12 mm each), 128 to 248 the jaw (120 = all of it). Read by VERT_BEGIN in src/render/shaders.ts.
const SKIN = 17, HAIR = 18, EYE = 19, LID = 0.00012;
const ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const deg = (y, z) => (Math.atan2(y, z) * 180) / Math.PI;

/** Measures the full model of a person. `g`: arrays of collect() with positions in metres, y up, face towards +z. */
export function measureFace(g) {
  const { kind, at, all, skin } = open(g), eyes = all.filter((i) => kind(i) === EYE).map(at);
  if (!eyes.length || !skin.length) throw new Error('no eyes or skin');
  const lids = [1, -1].map((side) => measureEye(skin.map(at), eyes.filter((p) => p[0] * side > 0))), seam = findLips(skin.map(at), lids[0].c[1]);
  if (!seam) throw new Error('no lips');
  return { lids, seam };
}

/** Marks lids and jaw of the full model or of a simpler one. */
export function markFace(g, { lids, seam }, head) {
  const { kind, at, all, skin } = open(g);
  for (const l of lids) closeLids(g, all.filter((i) => kind(i) === SKIN || kind(i) === HAIR), l, at);
  openJaw(g, skin, seam, at); shadeLips(g, skin, seam, at); darkInside(g, seam, head, skin[0]);
}

function open(g) {
  const all = [...Array(g.pos.length / 3).keys()], kind = (i) => g.mat[i * 4 + 1];
  return { all, kind, at: (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], skin: all.filter((i) => kind(i) === SKIN) };
}

function measureEye(skin, eye) {
  const range = (k) => [Math.min(...eye.map((p) => p[k])), Math.max(...eye.map((p) => p[k]))], [x0, x1] = range(0), [y0, y1] = range(1), R = (x1 - x0) / 2;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, range(2)[1] - R], rim = skin.map((p) => p.map((v, k) => v - c[k])).filter((p) => p[2] > 0 && Math.abs(p[0]) < R * 0.55 && Math.hypot(...p) > R * 0.88 && Math.hypot(...p) < R * 1.2);
  const up = Math.min(...rim.filter((p) => deg(p[1], p[2]) > -5).map((p) => p[1])), low = Math.max(...rim.filter((p) => deg(p[1], p[2]) < -12).map((p) => p[1])), gap = up - low;
  if (!(gap > 0.003 && gap < 0.015)) throw new Error(`eye with an opening of ${gap}: ${skin.map((p) => p.map((v, k) => v - c[k])).filter((p) => p[2] > 0 && Math.abs(p[0]) < R * 0.7 && Math.hypot(...p) < R * 1.4).map((p) => `${deg(p[1], p[2]).toFixed(0)}:${(Math.hypot(...p) / R).toFixed(2)}:${(p[0] / R).toFixed(1)}`).join(' ')}`);
  return { c, R, up, low };
}

/** The upper lid comes down to the lower one; less towards the corners of the eye and towards the brow. */
function closeLids(g, points, { c, R, up, low }, at) {
  const gap = up - low, top = deg(up, R);
  for (const i of points) {
    const p = at(i).map((v, k) => v - c[k]), x = p[0] / (R * 1.02), wide = Math.max(0, 1 - x * x) ** 0.6;
    if (p[2] <= 0 || Math.hypot(...p) > R * 2.1 || p[1] < low + gap * wide * 0.55) continue;
    g.mat[i * 4 + 3] = Math.min(120, Math.round(((gap + 0.0018) * wide * (1 - ss(deg(p[1], p[2]), top + 4, top + 32))) / LID));
  }
}

/** The line where the lips meet: the deepest place between two fuller ones. */
function findLips(points, eyeY) {
  const mid = points.filter((p) => Math.abs(p[0]) < 0.006 && p[1] < eyeY - 0.052 && p[1] > eyeY - 0.092 && p[2] > 0.03);
  const best = (p) => { const over = mid.filter((q) => q[1] > p[1] + 0.001 && q[1] < p[1] + 0.012), under = mid.filter((q) => q[1] < p[1] - 0.001 && q[1] > p[1] - 0.010); return over.length && under.length ? Math.min(Math.max(...over.map((q) => q[2])), Math.max(...under.map((q) => q[2]))) - p[2] : 0; };
  const s = mid.map((p) => [best(p), p]).sort((a, b) => b[0] - a[0])[0];
  return s && s[0] > 0.003 ? { y: s[1][1], z: s[1][2], lip: s[1][2] + s[0] } : null;
}

const MOUTH = 0.024;
function openJaw(g, skin, { y, z }, at) {
  const own = heights(g);
  for (const i of skin) {
    const p = at(i), h = p[1] - y;
    if (h > 0.012 || h < -0.075 || p[2] < 0 || !own.has(i)) continue;
    const side = ss(Math.abs(p[0]), MOUTH * 0.55, MOUTH * 1.15), lower = whichLip(h, g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], own.get(i) - p[1]);
    const w = (lower * (1 - side) + ss(h, 0.010, -0.022) * side) * ss(p[2], z - 0.062, z - 0.012) * (1 - ss(-h, 0.045, 0.072));
    if (w > 0.01) g.mat[i * 4 + 3] = 128 + Math.round(w * 120);
  }
}

/** 1 for the lower lip, 0 for the upper one. Where they meet, the lower lip faces up and the upper one down; behind them the skin joins both. */
function whichLip(h, up, out, neighbours) {
  if (Math.abs(h) > 0.005) return h < 0 ? 1 : 0;
  if (out < -0.7) return 0.5;
  if (Math.abs(up) > 0.2) return up > 0 ? 1 : 0;
  return neighbours < 0 ? 1 : 0;
}

/** Mean height of the triangles around each point. */
function heights(g) {
  const own = new Map();
  for (const { tris } of g.groups) for (let t = 0; t < tris.length; t += 3) {
    const three = tris.slice(t, t + 3), m = three.reduce((s, i) => s + g.pos[i * 3 + 1], 0) / 3;
    for (const i of three) { const o = own.get(i) ?? [0, 0]; o[0] += m; o[1]++; own.set(i, o); }
  }
  return new Map([...own].map(([i, [s, n]]) => [i, s / n]));
}

/** No light reaches the inner side of the lips: points at the seam whose surface faces up, down or back into the mouth get dark. */
function shadeLips(g, skin, { y, z }, at) {
  for (const i of skin) {
    const p = at(i), out = g.nrm[i * 3 + 2];
    if (Math.abs(p[0]) > MOUTH * 1.05 || Math.abs(p[1] - y) > 0.0065 || p[2] < z - 0.03) continue;
    const dark = 1 - 0.88 * (1 - ss(out, -0.25, 0.2));
    for (let k = 0; k < 3; k++) g.col[i * 4 + k] *= dark;
  }
}

/** Behind the lips the head is empty: a dark patch stands in for the inside of the mouth. */
function darkInside(g, { y, z }, head, like) {
  const first = g.pos.length / 3, w = MOUTH * 0.92, tris = [], ring = [[-w, 0, -0.008], [-w * 0.55, 0.004, -0.004], [w * 0.55, 0.004, -0.004], [w, 0, -0.008], [w * 0.55, -0.012, -0.007], [-w * 0.55, -0.012, -0.007]];
  for (const [dx, dy, dz] of ring) {
    g.pos.push(dx, y + dy, z + dz - 0.001); g.nrm.push(0, 0, 1); g.uv.push(g.uv[like * 2], g.uv[like * 2 + 1]);
    g.col.push(0.09, 0.05, 0.05, 1);
    g.mat.push(g.mat[like * 4], SKIN, 200, 0);
    g.joints.push(head, 0, 0, 0); g.weights.push(1, 0, 0, 0);
  }
  for (const t of [[0, 5, 1], [1, 5, 4], [1, 4, 2], [2, 4, 3]]) tris.push(...t.map((k) => first + k));
  g.groups.push({ order: g.groups[0].order, tris });
}
