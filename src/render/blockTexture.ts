import * as THREE from 'three';
import { fetchOk } from './assetPack';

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

export async function loadBlocks(url: string, size: number, form: 'bc1' | 'etc', anisotropy: number): Promise<THREE.CompressedTexture> {
  const levels = levelsOf(await (await fetchOk(url)).arrayBuffer(), size);
  const t = new THREE.CompressedTexture(levels, size, size, form === 'bc1' ? THREE.RGB_S3TC_DXT1_Format : THREE.RGB_ETC2_Format);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
