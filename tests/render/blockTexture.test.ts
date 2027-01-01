import { existsSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { packBlocks, unpack } from '../../scripts/blocks.mjs';
import { levelsOf } from '../../src/render/blockTexture';
import { GOODS } from '../../src/render/textures';

const SIZE = 64;
/** Soft colours, as in a photograph. */
const picture = (): Buffer => Buffer.from(Array.from({ length: SIZE * SIZE * 3 }, (_, i) => {
  const p = Math.floor(i / 3), x = p % SIZE, y = Math.floor(p / SIZE);
  return Math.round([90 + x * 2, 60 + y * 2, 120 + 40 * Math.sin((x + y) / 9)][i % 3]!);
}));

test('packed pictures look like the original in both forms', async () => {
  const src = picture(), file = await sharp(src, { raw: { width: SIZE, height: SIZE, channels: 3 } }).png().toBuffer(), packs = await packBlocks(file, SIZE);
  for (const form of ['bc1', 'etc'] as const) {
    const first = levelsOf(new Uint8Array(packs[form]).buffer, SIZE)[0]!, back = unpack(Buffer.from(first.data), SIZE, form);
    let err = 0;
    for (let i = 0; i < SIZE * SIZE; i++) for (let c = 0; c < 3; c++) err += Math.abs(src[i * 3 + c]! - back[i * 3 + c]!);
    expect(err / src.length, form).toBeLessThan(5);
  }
});

test('a packed file holds every size down to one pixel, and nothing else', () => {
  const blocks = 256 + 64 + 16 + 4 + 1 + 1 + 1, all = levelsOf(new ArrayBuffer(blocks * 8), SIZE);
  expect(all.map((l) => l.width)).toEqual([64, 32, 16, 8, 4, 2, 1]);
  expect(() => levelsOf(new ArrayBuffer(blocks * 8 + 8), SIZE)).toThrow(/bytes/);
});

test('the game ships both forms and a plain picture of every packed atlas', () => {
  const unpacked = (name: string): Uint8Array<ArrayBuffer> => new Uint8Array(gunzipSync(readFileSync(`public/assets/${name}.bin`)));
  for (const form of ['bc1', 'etc']) expect(unpacked(`goods_atlas_top_${form}`).length, 'the full size of the goods, which arrives later').toBe((2048 * 2048) / 2);
  for (const [name, size] of [['banner_atlas', 1024], ['billboard_atlas', 1024], [GOODS.name, GOODS.first]] as const) {
    for (const form of ['bc1', 'etc']) expect(() => levelsOf(unpacked(`${name}_${form}`).buffer, size)).not.toThrow();
    expect(existsSync(`public/assets/${name}.webp`) && statSync(`public/assets/${name}.webp`).size > 1000).toBe(true);
  }
});
