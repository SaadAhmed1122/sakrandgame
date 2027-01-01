import * as THREE from 'three';
import type { Downloads } from './files';

/** Packed pictures that the graphics card reads without unpacking them, made by scripts/blocks.mjs: BC1 for computers, ETC for phones, null when it knows neither. */
export type BlockForm = 'bc1' | 'etc' | null;

export function blockForm(renderer: THREE.WebGLRenderer): BlockForm {
  if (renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb')) return 'bc1';
  return renderer.extensions.has('WEBGL_compressed_texture_etc') ? 'etc' : null;
}

interface Level { data: Uint8Array<ArrayBuffer>; width: number; height: number }

/** Cuts a file into its sizes, the largest first. Every 4 x 4 pixels take 8 bytes. */
export function levelsOf(file: ArrayBuffer, size: number): Level[] {
  const out: Level[] = [];
  let at = 0;
  for (let s = size; s >= 1; s >>= 1) {
    const bytes = Math.max(1, s >> 2) ** 2 * 8;
    out.push({ data: new Uint8Array(file, at, bytes), width: s, height: s });
    at += bytes;
  }
  if (at !== file.byteLength) throw new Error(`A packed picture of ${size} pixels should have ${at} bytes, not ${file.byteLength}`);
  return out;
}

export async function loadBlocks(files: Downloads, name: string, size: number, form: 'bc1' | 'etc', anisotropy: number): Promise<THREE.CompressedTexture> {
  const levels = levelsOf((await files.get(`${name}_${form}.bin`)).buffer, size);
  const t = new THREE.CompressedTexture(levels, size, size, form === 'bc1' ? THREE.RGB_S3TC_DXT1_Format : THREE.RGB_ETC2_Format);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Puts the next larger size in front of a picture that began without it. The materials that show it keep working. */
export async function sharpen(t: THREE.CompressedTexture, files: Downloads, name: string, form: 'bc1' | 'etc'): Promise<void> {
  const data = await files.get(`${name}_top_${form}.bin`), size = t.image.width * 2;
  if (data.length !== (size * size) / 2) throw new Error(`The largest size of ${name} has ${data.length} bytes, not ${(size * size) / 2}`);
  t.dispose(); // the graphics card reserved room for the smaller sizes only
  t.mipmaps = [{ data, width: size, height: size }, ...(t.mipmaps as Level[])];
  t.image = { width: size, height: size } as typeof t.image;
  t.needsUpdate = true;
}
