/**
 * Fonts for the web: assets/fonts/*.ttf -> public/fonts/*.woff2. Run: node src/ui/dev/build_fonts.mjs
 * No font tool is installed, so this does two small jobs itself:
 *  - Latin fonts: empty the outlines of glyphs the UI never uses (glyph ids stay the same).
 *  - WOFF2 packing with the "null transform" the format allows, compressed with Node's brotli.
 * Arabic-script fonts keep every glyph: their shaping tables reach glyphs that no character maps to.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const root = new URL('../../../', import.meta.url);
const LATIN = [[0x20, 0x7e], [0xa0, 0xff], [0x2010, 0x2026], [0x2032, 0x2033], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2190, 0x2193], [0x2212, 0x2212]];

function readTables(buf) {
  const out = new Map();
  for (let i = 0; i < buf.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    const offset = buf.readUInt32BE(at + 8);
    out.set(buf.toString('latin1', at, at + 4), Buffer.from(buf.subarray(offset, offset + buf.readUInt32BE(at + 12))));
  }
  return out;
}

function glyphIds(cmap, ranges) {
  const ids = new Set([0]);
  const wanted = ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const sub = cmap.readUInt32BE(4 + i * 8 + 4);
    if (cmap.readUInt16BE(sub) !== 4) continue;
    const seg = cmap.readUInt16BE(sub + 6) / 2;
    const end = sub + 14, start = end + seg * 2 + 2, delta = start + seg * 2, off = delta + seg * 2;
    for (const c of wanted) {
      for (let s = 0; s < seg; s++) {
        if (c > cmap.readUInt16BE(end + s * 2)) continue;
        const first = cmap.readUInt16BE(start + s * 2);
        if (c < first) break;
        const ro = cmap.readUInt16BE(off + s * 2);
        const d = cmap.readUInt16BE(delta + s * 2);
        const raw = ro ? cmap.readUInt16BE(off + s * 2 + ro + (c - first) * 2) : c;
        if (raw) ids.add((raw + d) & 0xffff);
        break;
      }
    }
  }
  return ids;
}

function offsets(table, count, long, base, short2 = true) {
  return Array.from({ length: count + 1 }, (_, i) => (long ? table.readUInt32BE(base + i * 4) : table.readUInt16BE(base + i * 2) * (short2 ? 2 : 1)));
}

function addComponents(glyf, loca, ids) {
  for (const id of ids) {
    let p = loca[id];
    if (loca[id + 1] === p || glyf.readInt16BE(p) >= 0) continue;
    p += 10;
    for (let flags = 0x20; flags & 0x20; ) {
      flags = glyf.readUInt16BE(p);
      ids.add(glyf.readUInt16BE(p + 2));
      p += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
    }
  }
}

function keep(data, offs, ids, base = 0) {
  const parts = [], out = [0];
  let total = 0;
  for (let i = 0; i + 1 < offs.length; i++) {
    if (ids.has(i) && offs[i + 1] > offs[i]) {
      const part = data.subarray(base + offs[i], base + offs[i + 1]);
      const pad = Buffer.alloc((4 - (part.length % 4)) % 4);
      parts.push(part, pad);
      total += part.length + pad.length;
    }
    out.push(total);
  }
  return { data: Buffer.concat(parts), offs: out };
}

const u32s = (list) => { const b = Buffer.alloc(list.length * 4); list.forEach((v, i) => b.writeUInt32BE(v, i * 4)); return b; };

function subsetLatin(t, drop) {
  const count = t.get('maxp').readUInt16BE(4);
  const long = t.get('head').readInt16BE(50) === 1;
  const loca = offsets(t.get('loca'), count, long, 0);
  const ids = glyphIds(t.get('cmap'), LATIN);
  addComponents(t.get('glyf'), loca, ids);
  const g = keep(t.get('glyf'), loca, ids);
  t.set('glyf', g.data);
  t.set('loca', u32s(g.offs));
  t.get('head').writeInt16BE(1, 50);
  const gvar = t.get('gvar');
  if (gvar) {
    const isLong = (gvar.readUInt16BE(14) & 1) === 1;
    const arrayAt = gvar.readUInt32BE(16);
    const v = keep(gvar, offsets(gvar, count, isLong, 20), ids, arrayAt);
    const header = Buffer.from(gvar.subarray(0, 20));
    const sharedAt = gvar.readUInt32BE(8);
    const shared = gvar.subarray(sharedAt, sharedAt + gvar.readUInt16BE(6) * gvar.readUInt16BE(4) * 2);
    const table = u32s(v.offs);
    header.writeUInt32BE(20 + table.length, 8);
    header.writeUInt16BE(1, 14);
    header.writeUInt32BE(20 + table.length + shared.length, 16);
    t.set('gvar', Buffer.concat([header, table, shared, v.data]));
  }
  for (const d of drop) t.delete(d);
}

function base128(n) {
  const out = [n & 0x7f];
  while ((n >>>= 7)) out.unshift((n & 0x7f) | 0x80);
  return Buffer.from(out);
}

function woff2(t, flavor) {
  const post = Buffer.alloc(32);
  t.get('post').copy(post, 0, 0, 32);
  post.writeUInt32BE(0x00030000, 0);
  t.set('post', post);
  t.delete('DSIG');
  t.get('head').writeUInt16BE(t.get('head').readUInt16BE(16) | 0x0800, 16);
  const tags = [...t.keys()].filter((k) => k !== 'loca').sort();
  tags.splice(tags.indexOf('glyf') + 1, 0, 'loca');
  const dir = Buffer.concat(tags.map((tag) => {
    const known = { glyf: 10, loca: 11 }[tag];
    const head = known ? Buffer.from([known | 0xc0]) : Buffer.concat([Buffer.from([63]), Buffer.from(tag, 'latin1')]);
    return Buffer.concat([head, base128(t.get(tag).length)]);
  }));
  const raw = Buffer.concat(tags.map((tag) => t.get(tag)));
  const body = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
  const head = Buffer.alloc(48);
  head.write('wOF2', 0, 'latin1');
  flavor.copy(head, 4);
  const size = 48 + dir.length + body.length;
  const padded = Math.ceil(size / 4) * 4;
  head.writeUInt32BE(padded, 8);
  head.writeUInt16BE(tags.length, 12);
  head.writeUInt32BE(12 + tags.length * 16 + tags.reduce((n, k) => n + Math.ceil(t.get(k).length / 4) * 4, 0), 16);
  head.writeUInt32BE(body.length, 20);
  head.writeUInt16BE(1, 24);
  return Buffer.concat([head, dir, body, Buffer.alloc(padded - size)]);
}

mkdirSync(new URL('public/fonts/', root), { recursive: true });
const jobs = [
  ['Anton-Regular', 'anton', ['GSUB', 'GDEF']],
  ['NotoSans', 'noto-sans', ['GSUB', 'GPOS', 'GDEF']],
  ['NotoSansArabic', 'noto-sans-arabic', null],
  ['NotoNastaliqUrdu', 'noto-nastaliq-urdu', null],
];
for (const [src, out, drop] of jobs) {
  const file = readFileSync(new URL(`assets/fonts/${src}.ttf`, root));
  const tables = readTables(file);
  if (drop) subsetLatin(tables, drop);
  const packed = woff2(tables, file.subarray(0, 4));
  writeFileSync(new URL(`public/fonts/${out}.woff2`, root), packed);
  console.log(`${out}.woff2 ${(packed.length / 1024).toFixed(0)} KB (ttf ${(file.length / 1024).toFixed(0)} KB)`);
}
for (const n of ['anton', 'notosans', 'notosansarabic', 'notonastaliqurdu']) copyFileSync(new URL(`assets/fonts/OFL-${n}.txt`, root), new URL(`public/fonts/OFL-${n}.txt`, root));
