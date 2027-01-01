import { assetUrl } from '../core/asset';

/** A mobile line often drops for a moment. Waits 1.2, 2.4 and 4.8 seconds between the tries. */
const TRIES = 4, FIRST_WAIT = 600;
/** Milliseconds without a single byte after which the line counts as dead. */
const SILENCE = 25_000;
/** When the last byte of any file arrived. Files wait for each other on a slow line, so silence of one file alone means nothing. */
let heard = 0;

async function read(url: string, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const stop = new AbortController(), parts: Uint8Array[] = [];
  const begun = performance.now(), watch = setInterval(() => { if (performance.now() - Math.max(begun, heard) > SILENCE) stop.abort(new Error(`Nothing arrived for ${url}`)); }, SILENCE / 5);
  let size = 0;
  try {
    const r = await fetch(assetUrl(url), { signal: stop.signal });
    if (!r.ok || !r.body) throw new Error(`Could not load ${url} (${r.status})`);
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      heard = performance.now();
      parts.push(value); size += value.length; onBytes(value.length);
    }
  } finally { clearInterval(watch); }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Undoes the compression of scripts/build_assets.mjs. Web servers do not compress .bin files themselves. */
export async function unzip(file: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  if (file[0] !== 0x1f || file[1] !== 0x8b) return file;
  if (typeof DecompressionStream === 'undefined') return (await import('three/examples/jsm/libs/fflate.module.js')).gunzipSync(file) as Uint8Array<ArrayBuffer>; // Safari before 16.4
  return new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** One game file, ready to use. `onBytes` hears how much arrived, and a negative number when a try failed. */
export async function loadFile(url: string, onBytes: (n: number) => void = () => undefined): Promise<Uint8Array<ArrayBuffer>> {
  for (let i = 1; ; i++) {
    let got = 0;
    try { return await unzip(await read(url, (n) => { got += n; onBytes(n); })); } catch (err) {
      onBytes(-got);
      if (i === TRIES) throw err;
      console.warn(`Loading ${url} again`, err);
      await new Promise((r) => { setTimeout(r, FIRST_WAIT * 2 ** i); });
    }
  }
}

/** Files that are loaded together, with one progress from 0 to 1 by their size. Ask for all of them before the first arrives. */
export class Downloads {
  private total = 0; private got = 0;

  /** `sizes`: bytes of every file, from the manifest. */
  constructor(private readonly base: string, private readonly sizes: Readonly<Record<string, number>>, private readonly tell: (ratio: number) => void = () => undefined) {}

  get(name: string): Promise<Uint8Array<ArrayBuffer>> {
    this.total += this.sizes[name] ?? 0;
    return loadFile(this.base + name, (n) => { this.got += n; if (this.total) this.tell(Math.min(1, this.got / this.total)); });
  }
}
