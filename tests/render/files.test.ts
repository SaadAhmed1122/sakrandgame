import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Quality } from '../../src/core/contracts';
import type { Manifest } from '../../src/render/assetPack';
import { binsFor } from '../../src/render/bins';
import { Downloads, loadFile, unzip } from '../../src/render/files';

const LEVELS: readonly Quality[] = ['low', 'medium', 'high'];
const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) as Manifest;
const text = (b: Uint8Array): string => new TextDecoder().decode(b);
const answer = (s: string): Response => new Response(new TextEncoder().encode(s));
/** Sends a few bytes and then loses the connection. */
const torn = (): Response => {
  let sent = false;
  return new Response(new ReadableStream({ pull(c) { if (sent) c.error(new TypeError('network error')); else { sent = true; c.enqueue(new Uint8Array(3)); } } }));
};

beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Lets the waiting times between the tries pass. */
async function settled<T>(p: Promise<T>): Promise<T> {
  const done = p.then((value) => ({ value }), (error: unknown) => ({ error }));
  await vi.runAllTimersAsync();
  const r = await done;
  if ('error' in r) throw r.error;
  return r.value;
}

test('packed files are unpacked, and plain ones stay as they are', async () => {
  vi.useRealTimers();
  const data = new TextEncoder().encode('Sakrand '.repeat(500));
  expect(await unzip(new Uint8Array(gzipSync(data)))).toEqual(data);
  expect(await unzip(data)).toBe(data);
});

test('browsers without DecompressionStream can unpack as well', async () => {
  vi.useRealTimers(); vi.stubGlobal('DecompressionStream', undefined);
  const data = new TextEncoder().encode('Sakrand '.repeat(500));
  expect(text(await unzip(new Uint8Array(gzipSync(data))))).toBe(text(data));
});

test('a lost connection is tried again, and the progress does not count the lost part', async () => {
  const replies = [(): Response => new Response(null, { status: 503 }), torn, (): Response => answer('town')], fetch = vi.fn(async () => replies.shift()!());
  vi.stubGlobal('fetch', fetch);
  let got = 0;
  expect(text(await settled(loadFile('a.bin', (n) => { got += n; })))).toBe('town');
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(got).toBe(4);
});

test('a file that never comes is an error that names it', async () => {
  const fetch = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await expect(settled(loadFile('assets/kit.bin'))).rejects.toThrow(/kit\.bin \(404\)/);
  expect(fetch).toHaveBeenCalledTimes(4);
});

test('a connection that goes silent is given up and tried again', async () => {
  let calls = 0;
  vi.stubGlobal('fetch', vi.fn((_: string, o: { signal: AbortSignal }) => (calls++ ? Promise.resolve(answer('town')) : new Promise<Response>((_r, no) => { o.signal.addEventListener('abort', () => { no(o.signal.reason as Error); }); }))));
  expect(text(await settled(loadFile('a.bin')))).toBe('town');
});

test('a file that waits for its turn behind others is left alone', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    calls.push(url);
    if (url.startsWith('late')) return new Promise<Response>((r) => { setTimeout(() => r(answer('town')), 70_000); });
    let n = 0;
    return Promise.resolve(new Response(new ReadableStream({ pull: (c) => new Promise<void>((r) => { setTimeout(() => { if (++n > 7) c.close(); else c.enqueue(new Uint8Array(1)); r(); }, 10_000); }) })));
  }));
  const [late, steady] = await settled(Promise.all([loadFile('late.bin'), loadFile('steady.bin')]));
  expect([text(late), steady.length, calls.length]).toEqual(['town', 7, 2]);
});

test('the progress follows the size of the files', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => answer('x'.repeat(url.startsWith('/big') ? 90 : 10))));
  const seen: number[] = [], files = new Downloads('/', { big: 90, small: 10 }, (r) => seen.push(r));
  await settled(Promise.all([files.get('big'), files.get('small')]));
  expect(seen.at(-1)).toBe(1);
  expect(seen.some((r) => r === 0.9 || r === 0.1)).toBe(true);
});

test('the manifest knows the true size of every file', () => {
  for (const [name, size] of Object.entries(manifest.sizes)) expect(statSync(`public/assets/${name}`).size, name).toBe(size);
});

test('every level loads exactly one body for everybody, and nothing that is missing', () => {
  const bins = new Set(Object.values(manifest.meshes).map((m) => m.bin));
  for (const q of LEVELS) {
    const { first, later } = binsFor(q), all = [...first, ...later];
    for (const b of all) { expect(b === 'bones' || bins.has(b), b).toBe(true); expect(manifest.sizes[`${b}.bin`], b).toBeGreaterThan(0); }
    for (const [fine, plain] of [['hero', 'hero_plain'], ['people', 'people_plain']] as const) expect([fine, plain].filter((b) => all.includes(b)), q).toHaveLength(1);
    for (const b of bins) if (!/^(hero|people)/.test(b)) expect(all, q).toContain(b);
  }
});

test('the first start stays small', () => {
  const need = (q: Quality): number => binsFor(q).first.reduce((sum, b) => sum + manifest.sizes[`${b}.bin`]!, 0) / 1024;
  expect(need('low')).toBeLessThan(3800);
  expect(need('high')).toBeLessThan(4600);
});
