import * as THREE from 'three';
import { QUALITY } from '../data/quality';
import type { Quality } from '../core/contracts';
import { fetchOk } from './assetPack';
import { loadBlocks, type BlockForm } from './blockTexture';
import spec from './materials.json';

export interface TextureSet {
  albedo: THREE.DataArrayTexture; detail: THREE.DataArrayTexture | null;
  signs: THREE.Texture; banners: THREE.Texture; billboards: THREE.Texture; goods: THREE.Texture; foliage: THREE.Texture; macro: THREE.DataTexture; sky: THREE.Texture;
}


export async function loadTextures(base: string, q: Quality, anisotropy: number, form: BlockForm, onProgress: (r: number) => void): Promise<TextureSet> {
  const s = QUALITY[q].textures, n = spec.layers.length, total = n * (s.detail ? 2 : 1) + 6;
  let done = 0;
  const tick = (): void => onProgress(++done / total);
  const packed = async (name: string, size: number): Promise<THREE.Texture> => {
    if (!form) return loadAtlas(`${base}${name}.webp`, anisotropy, tick);
    const t = await loadBlocks(`${base}${name}_${form}.bin`, size, form, anisotropy);
    tick();
    return t;
  };
  const [albedo, detail, signs, banners, billboards, goods, foliage, sky] = await Promise.all([
    loadArray(`${base}tex${s.file}/a`, n, s.albedo, true, anisotropy, tick),
    s.detail ? loadArray(`${base}tex512/n`, n, s.detail, false, anisotropy, tick) : Promise.resolve(null),
    loadAtlas(`${base}${s.signs}.webp`, anisotropy, tick), packed('banner_atlas', 1024),
    packed('billboard_atlas', 1024), packed('goods_atlas', 2048), loadAtlas(`${base}foliage.webp`, 1, tick),
    loadAtlas(`${base}${QUALITY[q].sky}.webp`, 1, tick),
  ]);
  // Shapes, not colours. No smaller versions: they would show a seam where the panorama closes.
  sky.colorSpace = THREE.NoColorSpace; sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter; sky.wrapS = THREE.RepeatWrapping;
  return { albedo, detail, signs, banners, billboards, goods, foliage, sky, macro: macroNoise(256) };
}

async function loadBitmap(url: string): Promise<ImageBitmap> {
  return createImageBitmap(await (await fetchOk(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

async function loadArray(prefix: string, layers: number, size: number, srgb: boolean, anisotropy: number, tick: () => void): Promise<THREE.DataArrayTexture> {
  const data = new Uint8Array(size * size * 4 * layers);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.imageSmoothingQuality = 'high';
  await Promise.all(Array.from({ length: layers }, async (_, i) => {
    const bmp = await loadBitmap(`${prefix}${String(i).padStart(2, '0')}.webp`);
    ctx.clearRect(0, 0, size, size); // pictures with cut-out hair would show the one before
    ctx.drawImage(bmp, 0, 0, size, size);
    bmp.close();
    data.set(ctx.getImageData(0, 0, size, size).data, i * size * size * 4);
    tick();
  }));
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  // The pixels live on the GPU from now on; a lost context reloads the page.
  t.onUpdate = () => { t.image.data = null as unknown as Uint8Array<ArrayBuffer>; };
  return t;
}

async function loadAtlas(url: string, anisotropy: number, tick: () => void): Promise<THREE.Texture> {
  let source: ImageBitmap | HTMLCanvasElement;
  try { source = await loadBitmap(url); } catch (err) {
    console.error(err);
    source = document.createElement('canvas'); source.width = source.height = 4;
  }
  const t = new THREE.Texture(source);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  tick();
  return t;
}

/** Tileable value noise, five octaves, stretched to the full 0..1 range. */
function macroNoise(size: number): THREE.DataTexture {
  const out = new Float32Array(size * size);
  let seed = 1853;
  const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let oct = 0, cells = 4, amp = 1; oct < 5; oct++, cells *= 2, amp *= 0.55) {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      const sx = smooth(fx - ix), sy = smooth(fy - iy), at = (a: number, b: number): number => g[(b % cells) * cells + (a % cells)]!;
      out[y * size + x]! += amp * ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy);
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const px = new Uint8Array(size * size * 2); // the shaders read x and y only
  out.forEach((v, i) => { px.fill(Math.round(((v - lo) / (hi - lo)) * 255), i * 2, i * 2 + 2); });
  const t = new THREE.DataTexture(px, size, size, THREE.RGFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const smooth = (t: number): number => t * t * (3 - 2 * t);
