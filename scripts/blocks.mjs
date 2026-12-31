// Pictures in the packed form that graphics cards read directly: 4 x 4 pixels in 8 bytes, an eighth of the memory of plain pictures.
// Computers read BC1, phones ETC. No outside program is needed. A file holds all sizes down to 1 x 1, the largest first.
import sharp from 'sharp';

const clamp = (v, hi = 255) => (v < 0 ? 0 : v > hi ? hi : v);

/** BC1: two colours on the main axis of the block and two between them. */
function bc1(p, out, o) {
  const mean = [0, 0, 0], cov = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 48; i++) mean[i % 3] += p[i] / 16;
  for (let i = 0; i < 48; i += 3) { const r = p[i] - mean[0], g = p[i + 1] - mean[1], b = p[i + 2] - mean[2]; cov[0] += r * r; cov[1] += r * g; cov[2] += r * b; cov[3] += g * g; cov[4] += g * b; cov[5] += b * b; }
  let ax = [1, 1, 1];
  for (let k = 0; k < 6; k++) {
    const v = [cov[0] * ax[0] + cov[1] * ax[1] + cov[2] * ax[2], cov[1] * ax[0] + cov[3] * ax[1] + cov[4] * ax[2], cov[2] * ax[0] + cov[4] * ax[1] + cov[5] * ax[2]], l = Math.hypot(...v);
    if (l < 1e-6) break;
    ax = v.map((x) => x / l);
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 48; i += 3) { const d = (p[i] - mean[0]) * ax[0] + (p[i + 1] - mean[1]) * ax[1] + (p[i + 2] - mean[2]) * ax[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  const inset = (hi - lo) / 16, q = (d) => [31, 63, 31].map((m, k) => clamp(Math.round(((mean[k] + ax[k] * d) * m) / 255), m));
  let best = null;
  const attempt = (a, b) => {
    let x = (a[0] << 11) | (a[1] << 5) | a[2], y = (b[0] << 11) | (b[1] << 5) | b[2];
    if (x < y) { [x, y] = [y, x]; [a, b] = [b, a]; }
    const c = [a, b].map((v) => [(v[0] << 3) | (v[0] >> 2), (v[1] << 2) | (v[1] >> 4), (v[2] << 3) | (v[2] >> 2)]);
    const pal = x === y ? [c[0]] : [c[0], c[1], c[0].map((v, k) => (2 * v + c[1][k]) / 3), c[0].map((v, k) => (v + 2 * c[1][k]) / 3)], idx = [];
    let err = 0;
    for (let i = 0; i < 48; i += 3) {
      let e = Infinity, w = 0;
      pal.forEach((v, k) => { const d = (p[i] - v[0]) ** 2 + (p[i + 1] - v[1]) ** 2 + (p[i + 2] - v[2]) ** 2; if (d < e) { e = d; w = k; } });
      err += e; idx.push(w);
    }
    if (!best || err < best.err) best = { err, x, y, idx };
    return idx;
  };
  const idx = attempt(q(hi - inset), q(lo + inset));
  // Once more with the two colours that fit these choices best.
  const part = [1, 0, 2 / 3, 1 / 3]; let aa = 0, ab = 0, bb = 0; const ra = [0, 0, 0], rb = [0, 0, 0];
  idx.forEach((w, i) => { const s = part[w], t = 1 - s; aa += s * s; ab += s * t; bb += t * t; for (let k = 0; k < 3; k++) { ra[k] += s * p[i * 3 + k]; rb[k] += t * p[i * 3 + k]; } });
  const det = aa * bb - ab * ab;
  if (Math.abs(det) > 1e-4) {
    const fit = (u, v) => [31, 63, 31].map((m, k) => clamp(Math.round((((u[0] * ra[k] + u[1] * rb[k]) / v) * m) / 255), m));
    attempt(fit([bb, -ab], det), fit([-ab, aa], det));
  }
  out.writeUInt16LE(best.x, o); out.writeUInt16LE(best.y, o + 2);
  out.writeUInt32LE(best.idx.reduce((s, w, i) => (s | (w << (i * 2))) >>> 0, 0), o + 4);
}

const TABLES = [[2, 8], [5, 17], [9, 29], [13, 42], [18, 60], [24, 80], [33, 106], [47, 183]];
/** Pixels of the two halves of a block: side by side, or one above the other. */
const HALVES = [0, 1].map((flip) => [0, 1].map((h) => [...Array(16).keys()].filter((i) => ((flip ? i >> 2 : i & 3) >> 1) === h)));

function half(p, pixels, base) {
  let best = null;
  TABLES.forEach(([s, l], t) => {
    const mods = [s, l, -s, -l], idx = []; let err = 0;
    for (const i of pixels) {
      let e = Infinity, w = 0;
      for (let k = 0; k < 4; k++) { let d = 0; for (let c = 0; c < 3; c++) d += (clamp(base[c] + mods[k]) - p[i * 3 + c]) ** 2; if (d < e) { e = d; w = k; } }
      err += e; idx.push(w);
      if (best && err >= best.err) return;
    }
    best = { err, t, idx };
  });
  return best;
}

/** ETC1, which every ETC2 reader accepts: each half of the block has one colour and four steps of brightness. */
function etc(p, out, o) {
  let best = null;
  for (let flip = 0; flip < 2; flip++) {
    const mean = HALVES[flip].map((px) => [0, 1, 2].map((c) => px.reduce((s, i) => s + p[i * 3 + c], 0) / 8));
    const five = mean.map((m) => m.map((v) => Math.round((v * 31) / 255))), near = five[0].every((v, c) => { const d = five[1][c] - v; return d >= -4 && d <= 3; });
    const q = near ? five : mean.map((m) => m.map((v) => Math.round((v * 15) / 255))), base = q.map((m) => m.map((v) => (near ? (v << 3) | (v >> 2) : v * 17)));
    const h = HALVES[flip].map((px, k) => half(p, px, base[k])), err = h[0].err + h[1].err;
    if (!best || err < best.err) best = { err, flip, near, q, h };
  }
  const { flip, near, q, h } = best;
  for (let c = 0; c < 3; c++) out[o + c] = near ? (q[0][c] << 3) | ((q[1][c] - q[0][c]) & 7) : (q[0][c] << 4) | q[1][c];
  out[o + 3] = (h[0].t << 5) | (h[1].t << 2) | (near ? 2 : 0) | flip;
  let high = 0, low = 0;
  h.forEach((r, k) => HALVES[flip][k].forEach((i, n) => { const at = (i & 3) * 4 + (i >> 2); high |= (r.idx[n] >> 1) << at; low |= (r.idx[n] & 1) << at; }));
  out.writeUInt16BE(high, o + 4); out.writeUInt16BE(low, o + 6);
}

function encode(px, size, block) {
  const n = Math.max(1, size >> 2), out = Buffer.alloc(n * n * 8), p = new Uint8Array(48);
  for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
    for (let i = 0; i < 16; i++) { const at = (Math.min(size - 1, by * 4 + (i >> 2)) * size + Math.min(size - 1, bx * 4 + (i & 3))) * 3; p[i * 3] = px[at]; p[i * 3 + 1] = px[at + 1]; p[i * 3 + 2] = px[at + 2]; }
    block(p, out, (by * n + bx) * 8);
  }
  return out;
}

/** A square picture with all its smaller sizes, in both forms. */
export async function packBlocks(file, size) {
  const bc = [], et = [];
  for (let s = size; s >= 1; s >>= 1) {
    const px = await sharp(file).removeAlpha().toColourspace('srgb').resize(s, s, { fit: 'fill' }).raw().toBuffer();
    bc.push(encode(px, s, bc1)); et.push(encode(px, s, etc));
  }
  return { bc1: Buffer.concat(bc), etc: Buffer.concat(et) };
}

/** Reads the largest size back, for tests: red, green and blue of every pixel. */
export function unpack(data, size, form) {
  const n = size >> 2, px = new Uint8Array(size * size * 3);
  const put = (bx, by, i, c) => { const at = ((by * 4 + (i >> 2)) * size + bx * 4 + (i & 3)) * 3; for (let k = 0; k < 3; k++) px[at + k] = clamp(Math.round(c[k])); };
  for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
    const o = (by * n + bx) * 8;
    if (form === 'bc1') {
      const x = data.readUInt16LE(o), y = data.readUInt16LE(o + 2), bits = data.readUInt32LE(o + 4), c = [x, y].map((v) => [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31]);
      const mix = (a) => c[0].map((v, k) => v * a + c[1][k] * (1 - a)), pal = [c[0], c[1], mix(2 / 3), mix(1 / 3)];
      for (let i = 0; i < 16; i++) put(bx, by, i, pal[(bits >>> (i * 2)) & 3]);
    } else {
      const f = data[o + 3], flip = f & 1, near = f & 2, hi = data.readUInt16BE(o + 4), lo = data.readUInt16BE(o + 6), base = [[], []];
      for (let k = 0; k < 3; k++) {
        const v = data[o + k];
        if (near) { const a = v >> 3, d = (v & 7) > 3 ? (v & 7) - 8 : v & 7; base[0].push((a << 3) | (a >> 2)); base[1].push(((a + d) << 3) | ((a + d) >> 2)); } else { base[0].push((v >> 4) * 17); base[1].push((v & 15) * 17); }
      }
      for (let i = 0; i < 16; i++) {
        const h = (flip ? i >> 2 : i & 3) >> 1, at = (i & 3) * 4 + (i >> 2), [s, l] = TABLES[(f >> (h ? 2 : 5)) & 7], m = [s, l, -s, -l][(((hi >> at) & 1) << 1) | ((lo >> at) & 1)];
        put(bx, by, i, base[h].map((v) => v + m));
      }
    }
  }
  return px;
}
