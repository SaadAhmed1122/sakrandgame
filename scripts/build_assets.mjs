// Turns game/assets (Blender GLBs, PNG textures) and city.json into compact files in public/assets.
// Run: node scripts/build_assets.mjs [--only=tex,geo,city]   Format: see src/render/assetPack.ts
import { gzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { packBlocks } from './blocks.mjs';

const MODELS = 'game/assets/models/', TEX = 'game/assets/textures/', OUT = 'public/assets/';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ['tex', 'geo', 'city'];
const spec = JSON.parse(readFileSync('src/render/materials.json', 'utf8'));
const layerIndex = Object.fromEntries(spec.layers.map((n, i) => [n, i]));
const warnings = new Set();
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- textures

function textureFile(name, kind) {
  return [`T_${name}_${kind}.png`, ...(kind === 'albedo' ? [`T_${name}.png`, `T_Char_${name}.png`] : [])].map((f) => TEX + f).find(existsSync);
}

async function buildLayer(name, size, dir) {
  const i = String(layerIndex[name]).padStart(2, '0');
  const flat = (r, g, b) => sharp({ create: { width: size, height: size, channels: 3, background: { r, g, b } } });
  const alb = textureFile(name, 'albedo'), nrm = textureFile(name, 'normal'), orm = textureFile(name, 'orm');
  if (!alb && name !== 'Flat') warnings.add(`texture ${name} missing, using flat white`);
  const cut = /^Skin/.test(name); // strands of hair are cut out
  await (alb ? (cut ? sharp(alb).resize(size, size) : sharp(alb).resize(size, size).removeAlpha()) : flat(255, 255, 255)).webp({ quality: cut ? 88 : 82, alphaQuality: 90 }).toFile(`${dir}/a${i}.webp`);
  // Normal x, normal y and roughness share one image. The files have y up; texture coordinates run down, so y is turned round.
  const read = (file, r, g, b) => (file ? sharp(file).resize(size, size).removeAlpha().toColourspace('srgb') : flat(r, g, b)).raw().toBuffer();
  const [n, o] = await Promise.all([read(nrm, 128, 128, 255), read(orm, 255, 255, 0)]);
  const px = Buffer.alloc(size * size * 3);
  for (let p = 0; p < px.length; p += 3) { px[p] = n[p]; px[p + 1] = 255 - n[p + 1]; px[p + 2] = o[p + 1]; }
  await sharp(px, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 84 }).toFile(`${dir}/n${i}.webp`);
}

async function buildTextures() {
  for (const size of [512, 1024]) {
    const dir = `${OUT}tex${size}`;
    mkdirSync(dir, { recursive: true });
    for (const name of spec.layers) await buildLayer(name, size, dir);
  }
  for (const [file, w] of [['sign_atlas', 4096], ['sign_atlas_low', 3072], ['sign_atlas_min', 2048], ['banner_atlas', 1024], ['billboard_atlas', 1024], ['goods_atlas', 2048]]) await sharp(`${TEX}${file.replace(/_(low|min)$/, '')}.png`).resize({ width: w }).webp({ quality: 86 }).toFile(`${OUT}${file}.webp`);
  // The same again in the packed form that graphics cards read directly; the .webp files stay for browsers that can read neither.
  await Promise.all([['banner_atlas', 1024], ['billboard_atlas', 1024], ['goods_atlas', 2048]].map(async ([file, size]) => {
    for (const [form, data] of Object.entries(await packBlocks(`${TEX}${file}.png`, size))) {
      // The goods start with half the sharpness; the full size follows while people play, see src/render/blockTexture.ts.
      const top = file === 'goods_atlas' ? (size * size) / 2 : 0;
      if (top) store(`${file}_top_${form}`, data.subarray(0, top));
      store(`${file}_${form}`, data.subarray(top));
    }
  }));
  // Real clouds, see scripts/tools/make_sky.py.
  for (const [name, width] of [['sky', 2048], ['sky_low', 1280]]) await sharp(`${TEX}T_Sky.png`).removeAlpha().resize({ width }).webp({ lossless: true, effort: 6 }).toFile(`${OUT}${name}.webp`);
  const foliage = `${TEX}T_Foliage_albedo.png`;
  if (existsSync(foliage)) await sharp(foliage).resize({ width: 1024 }).webp({ quality: 88, alphaQuality: 90 }).toFile(`${OUT}foliage.webp`);
  else warnings.add('T_Foliage_albedo.png missing');
}

// ---------------------------------------------------------------- geometry

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const bins = {};
const manifest = { meshes: {}, vehicles: {}, characters: {}, colliders: {}, empties: {} };
const lin = (v) => Math.pow(v, 2.2);

function matSpec(name, table) {
  const id = (name ?? '').split('.')[0];
  const m = table[id] ?? spec.materials[id];
  if (!m) { warnings.add(`unknown material ${name}`); return { layer: 'Flat', rough: 0.8 }; }
  return m;
}

/** Collects triangles of a node subtree into plain arrays in the frame of `inverse`. */
function collect(node, out, table, toLocal, skinned = false) {
  const mesh = node.getMesh();
  if (mesh) for (const prim of mesh.listPrimitives()) appendPrim(prim, skinned ? IDENT : mul(toLocal, node.getWorldMatrix()), out, table, skinned, signCell(node.getName()));
}

/** One model for many real places: each one names its own cell in city.json. */
const OWN_SIGN = ['Bank', 'Office', 'School'];
/** Atlas cells for landmark boards, in the order of scripts/tools/make_signs.py. */
const LANDMARK_SIGNS = { BrickKiln: [42], CricketGround: [53], AlSafe: [9], WhiteRose: [8, 35], Garage: [28, 38, 29], FruitMarket: [54, 15], SabziMandi: [57, 60], BusTerminal: [63, 35], FuelStation: [48, 61], FlourMill: [41], MallahHouse: [15] };
function signCell(name) {
  const m = /^LANDMARK_(\w+?)_Sign_(\d+)/.exec(name);
  if (!m) return -1;
  if (OWN_SIGN.includes(m[1])) return -1;
  const list = LANDMARK_SIGNS[m[1]], i = Number(m[2]) - 1;
  return list ? list[Math.max(0, i) % list.length] : (m[1].length * 7 + i * 3) % 64;
}

function appendPrim(prim, m, out, table, skinned, cell) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), C = prim.getAttribute('COLOR_0');
  const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const s = matSpec(prim.getMaterial()?.getName(), table), base = (s.base ?? [1, 1, 1]).map(lin), uv = s.uv ?? 1, ground = table === spec.ground;
  const start = out.pos.length / 3, v = [0, 0, 0], n = [0, 1, 0], t = [0, 0], c = [1, 1, 1, 1];
  for (let i = 0; i < P.getCount(); i++) {
    P.getElement(i, v); if (N) N.getElement(i, n); if (U) U.getElement(i, t); if (C) C.getElement(i, c);
    out.pos.push(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]);
    const nx = m[0] * n[0] + m[4] * n[1] + m[8] * n[2], ny = m[1] * n[0] + m[5] * n[1] + m[9] * n[2], nz = m[2] * n[0] + m[6] * n[1] + m[10] * n[2], l = Math.hypot(nx, ny, nz) || 1;
    out.nrm.push(nx / l, ny / l, nz / l);
    out.uv.push(t[0] * uv, t[1] * uv);
    // Colour is stored as sqrt(c / 2) to keep dark tones and allow values up to 2.
    for (let k = 0; k < 3; k++) out.col.push(Math.sqrt(Math.min(1, Math.max(0, c[k] * base[k] / 2))));
    out.col.push(ground ? (s.order ?? 0) / 16 : 1);
    out.mat.push(layerIndex[s.layer] ?? 0, s.kind ?? (ground ? 23 : 0), Math.round((s.rough ?? 1) * 200), s.kind === 1 && cell >= 0 ? cell + 1 : Math.round((ground ? s.dust ?? 0 : s.metal ?? 0) * 255));
    if (skinned && J && W) { const j = J.getElement(i, []), w = W.getElement(i, []); out.joints.push(...j); out.weights.push(...w); }
  }
  const idx = prim.getIndices(), count = idx ? idx.getCount() : P.getCount();
  const tris = [];
  for (let i = 0; i < count; i++) tris.push(start + (idx ? idx.getScalar(i) : i));
  out.groups.push({ order: s.order ?? 0, tris });
}

const empty = () => ({ pos: [], nrm: [], uv: [], col: [], mat: [], joints: [], weights: [], groups: [] });
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; }
/** Inverse translation only: assets keep identity rotation at their roots. */
function toOrigin(node) { const t = node.getWorldTranslation(), m = [...IDENT]; m[12] = -t[0]; m[13] = -t[1]; m[14] = -t[2]; return m; }

const STRIDE = 24, SKIN_STRIDE = 32;

function pack(name, d, bin, meta = {}) {
  const nV = d.pos.length / 3;
  if (!nV) { warnings.add(`${name} has no geometry`); return; }
  const skinned = d.joints.length > 0, stride = skinned ? SKIN_STRIDE : STRIDE;
  const range = (a, n, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < a.length; i += n) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return [lo, Math.max(1e-6, hi - lo)]; };
  const pr = [0, 1, 2].map((k) => range(d.pos, 3, k)), ur = [0, 1].map((k) => range(d.uv, 2, k));
  const buf = Buffer.alloc(nV * stride);
  for (let i = 0; i < nV; i++) {
    const o = i * stride;
    for (let k = 0; k < 3; k++) buf.writeUInt16LE(Math.round(((d.pos[i * 3 + k] - pr[k][0]) / pr[k][1]) * 65535), o + k * 2);
    for (let k = 0; k < 3; k++) buf.writeInt8(Math.round(d.nrm[i * 3 + k] * 127), o + 8 + k);
    for (let k = 0; k < 4; k++) buf[o + 12 + k] = Math.round(d.col[i * 4 + k] * 255);
    for (let k = 0; k < 2; k++) buf.writeUInt16LE(Math.round(((d.uv[i * 2 + k] - ur[k][0]) / ur[k][1]) * 65535), o + 16 + k * 2);
    for (let k = 0; k < 4; k++) buf[o + 20 + k] = Math.min(255, d.mat[i * 4 + k]);
    if (skinned) for (let k = 0; k < 4; k++) { buf[o + 24 + k] = d.joints[i * 4 + k]; buf[o + 28 + k] = Math.round(d.weights[i * 4 + k] * 255); }
  }
  const [verts, index] = dedupe(buf, stride, d.groups.sort((a, b) => a.order - b.order).flatMap((g) => g.tris));
  const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true);
  const sorted = Buffer.alloc(unique * stride);
  for (let i = 0; i < verts.length / stride; i++) if (remap[i] !== 0xffffffff) verts.copy(sorted, remap[i] * stride, i * stride, (i + 1) * stride);
  const ev = MeshoptEncoder.encodeVertexBuffer(sorted, unique, stride), ei = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4);
  bin = binOf(name, bin);
  const b = (bins[bin] ??= { parts: [], size: 0 });
  const put = (u8) => { const at = b.size; b.parts.push(Buffer.from(u8)); b.size += u8.length; return [at, u8.length]; };
  manifest.meshes[name] = { bin, v: put(ev), i: put(ei), nv: unique, ni: index.length, min: pr.map((r) => r[0]), size: pr.map((r) => r[1]), uvMin: ur.map((r) => r[0]), uvSize: ur.map((r) => r[1]), ...(skinned ? { skin: 1 } : {}), ...meta };
}

/** Models that a graphics level never draws, or not at first, have files of their own: src/render/bins.ts says which are loaded when. */
function binOf(name, bin) {
  if (bin === 'landmarks') return name.endsWith('_LOD1') ? bin : 'landmarks_near';
  if (bin !== 'characters' || /_LOD[12]$/.test(name)) return bin;
  return (/^CHAR_player(_young)?(_LOD0)?$/.test(name) ? 'hero' : 'people') + (name.endsWith('_LOD0') ? '_plain' : '');
}

/** Web servers send .bin files as they are, so they are compressed here. Byte 9 names the computer that did it; it is the same everywhere. */
function store(name, data) {
  const zip = gzipSync(data, { level: 9 }); zip[9] = 255;
  writeFileSync(`${OUT}${name}.bin`, zip);
}

function dedupe(buf, stride, tris) {
  const seen = new Map(), index = new Uint32Array(tris.length), keep = [];
  const map = new Int32Array(buf.length / stride).fill(-1);
  tris.forEach((t, k) => {
    if (map[t] < 0) {
      const key = buf.toString('latin1', t * stride, (t + 1) * stride);
      let id = seen.get(key);
      if (id === undefined) { id = keep.length; seen.set(key, id); keep.push(t); }
      map[t] = id;
    }
    index[k] = map[t];
  });
  // Drop degenerate triangles that appear after quantisation.
  const good = []; for (let i = 0; i < index.length; i += 3) if (index[i] !== index[i + 1] && index[i + 1] !== index[i + 2] && index[i] !== index[i + 2]) good.push(index[i], index[i + 1], index[i + 2]);
  return [Buffer.concat(keep.map((t) => buf.subarray(t * stride, (t + 1) * stride))), new Uint32Array(good)];
}

const base = (n) => n.getName().replace(/\.\d+$/, '');
const topOf = (doc) => doc.getRoot().getDefaultScene()?.listChildren() ?? doc.getRoot().listScenes()[0].listChildren();
const walk = (node, fn) => { fn(node); node.listChildren().forEach((c) => walk(c, fn)); };

async function buildKit(file, bin) {
  const doc = await io.read(MODELS + file);
  for (const top of topOf(doc)) {
    const name = base(top);
    const geo = empty(), lod = empty(), local = toOrigin(top);
    walk(top, (n) => {
      const id = base(n);
      if (/-(col|convcol)only$/.test(id)) return;
      if (n.getMesh()) collect(n, id.endsWith('_LOD1') ? lod : geo, spec.materials, local);
      else if (n !== top && /^(FX_|Seat|Hitch)/.test(id)) { const w = mul(local, n.getWorldMatrix()); (manifest.empties[name.replace(/_LOD1$/, '')] ??= []).push([id, +w[12].toFixed(3), +w[13].toFixed(3), +w[14].toFixed(3)]); }
    });
    if (geo.pos.length) pack(name, geo, bin);
    if (lod.pos.length) pack(name.endsWith('_LOD1') ? name : `${name}_LOD1`, lod, bin);
  }
}

async function buildVehicle(file) {
  const id = file.slice(4, -4), doc = await io.read(MODELS + file);
  const body = empty(), lod = empty(), parts = {}, empties = {};
  for (const top of topOf(doc)) walk(top, (n) => {
    const name = base(n);
    if (!n.getMesh()) { const w = n.getWorldTranslation(); if (n !== top) empties[name] = w.map((v) => +v.toFixed(3)); return; }
    if (name.endsWith('_LOD1')) collect(n, lod, spec.materials, IDENT);
    else if (/^(Wheel_|Handlebar|Load_|Leg_)/.test(name)) { const g = empty(); collect(n, g, spec.materials, toOrigin(n)); parts[name] = { geo: g, at: n.getWorldTranslation().map((v) => +v.toFixed(4)) }; }
    else collect(n, body, spec.materials, IDENT);
  });
  pack(`VEH_${id}`, body, 'vehicles');
  if (lod.pos.length) pack(`VEH_${id}_LOD1`, lod, 'vehicles'); else warnings.add(`VEH_${id} has no LOD1`);
  const entry = { empties, parts: {} };
  for (const [name, p] of Object.entries(parts)) { pack(`VEH_${id}/${name}`, p.geo, 'vehicles'); entry.parts[name] = p.at; }
  manifest.vehicles[id] = entry;
}

async function buildGround() {
  const doc = await io.read(MODELS + 'world_ground.glb'), tiles = {};
  for (const top of topOf(doc)) walk(top, (n) => {
    if (!n.getMesh()) return;
    const key = n.getName().split('_').slice(1, 3).join('_');
    collect(n, (tiles[key] ??= empty()), spec.ground, IDENT);
  });
  for (const [k, g] of Object.entries(tiles)) pack(`GROUND_${k}`, g, 'ground');
}

function readColliders() {
  for (const dir of ['buildings', 'landmarks', 'props']) {
    const f = `scripts/blender/${dir}/colliders.json`;
    if (existsSync(f)) Object.assign(manifest.colliders, JSON.parse(readFileSync(f, 'utf8'))); else warnings.add(`${f} missing`);
  }
}

async function buildGeometry() {
  await MeshoptEncoder.ready;
  const files = readdirSync(MODELS).filter((f) => f.endsWith('.glb'));
  if (files.includes('world_ground.glb')) await buildGround();
  for (const f of files) {
    if (f.startsWith('kit_')) await buildKit(f, 'kit');
    else if (f.startsWith('LANDMARK_')) await buildKit(f, 'landmarks');
    else if (f.startsWith('VEH_')) await buildVehicle(f);
  }
  if (files.some((f) => f.startsWith('CHAR_'))) {
    const { buildCharacters } = await import('./build_characters.mjs');
    await buildCharacters({ io, MODELS, files, collect, empty, pack, spec, manifest, IDENT, warnings, store, walk, topOf, base });
  }
  readColliders();
  const plain = Object.keys(manifest.meshes).filter((n) => n.startsWith('CHAR_') && !/_LOD\d$/.test(n) && !manifest.meshes[`${n}_LOD0`]);
  const coarse = Object.keys(manifest.meshes).filter((n) => n.startsWith('LANDMARK_') && !n.endsWith('_LOD1') && !manifest.meshes[`${n}_LOD1`]);
  if (plain.length || coarse.length) throw new Error(`Without a simple form, which the start of the game needs: ${[...plain, ...coarse].join(', ')}`);
  for (const [name, b] of Object.entries(bins)) store(name, Buffer.concat(b.parts));
  writeFileSync(`${OUT}manifest.json`, JSON.stringify(manifest));
}

if (only.includes('tex')) await buildTextures();
if (only.includes('geo')) await buildGeometry();
if (only.includes('city')) writeFileSync(`${OUT}city.json`, JSON.stringify(JSON.parse(readFileSync('game/data/city.json', 'utf8'))));

/** The loading bar needs the size of every file. */
function writeSizes() {
  const all = JSON.parse(readFileSync(`${OUT}manifest.json`, 'utf8')), names = readdirSync(OUT, { recursive: true }).filter((f) => /^[^/]+\.(bin|webp)$|^tex\d+\//.test(f)).sort();
  all.sizes = Object.fromEntries(names.map((f) => [f, statSync(OUT + f).size]));
  writeFileSync(`${OUT}manifest.json`, JSON.stringify(all));
}
if (only.includes('tex') || only.includes('geo')) writeSizes();

let total = 0;
for (const f of readdirSync(OUT, { recursive: true })) { const s = statSync(OUT + f); if (s.isFile()) { total += s.size; if (!f.startsWith('tex')) console.log(String((s.size / 1024).toFixed(0)).padStart(7), 'KB', f); } }
console.log('total', (total / 1048576).toFixed(1), 'MB;', Object.keys(manifest.meshes).length, 'meshes');
for (const w of warnings) console.warn('WARN', w);
