/** CC BY-SA photos for the loading screen: resized to webp. Run: node src/ui/dev/build_photos.mjs */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../', import.meta.url);
const src = new URL('reference/images/wikimedia-commons/', root);
const jobs = [
  ['Dargah_Pir_Zakri_Outside_out.jpg', 'dargah-street.webp'],
  ['Dargah_Pir_Zakri_Outside.jpg', 'dargah-front.webp'],
  ['View_From_My_House_(Sakrand)_-_panoramio.jpg', 'house-view-1.webp'],
  ['View_From_Our_House_Sakrand_-_panoramio.jpg', 'house-view-2.webp'],
];
mkdirSync(new URL('public/photos/', root), { recursive: true });
for (const [from, to] of jobs) {
  const image = sharp(fileURLToPath(new URL(encodeURIComponent(from), src))).rotate();
  const meta = await image.metadata();
  // The panoramio pictures carry a burnt-in date stamp in the lowest sixth.
  if (from.startsWith('View')) image.extract({ left: 0, top: 0, width: meta.width, height: Math.round(meta.height * 0.84) });
  const done = await image.resize({ width: 1280, height: 860, fit: 'inside' }).webp({ quality: 68 }).toFile(fileURLToPath(new URL(`public/photos/${to}`, root)));
  console.log(to, done.width, done.height, `${Math.round(done.size / 1024)} KB`);
}
