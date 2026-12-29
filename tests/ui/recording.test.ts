import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import manifest from '../../src/data/voice_manifest.json';
import real from '../../src/data/voice_real.json';
import story from '../../src/data/voice_story_sd.json';

it('has every spoken line of the story in the lists for people who record', () => {
  for (const lang of ['ur', 'sd', 'en']) {
    const page = readFileSync(`docs/recording/${lang}.html`, 'utf8');
    expect(Object.keys(story).filter((id) => !page.includes(`id="${id}"`)), `${lang}: run python3 scripts/voice/studio.py script`).toEqual([]);
  }
});

it('knows and has every real recording', () => {
  const known: Readonly<Record<string, readonly string[]>> = real;
  for (const lang of ['ur', 'en', 'sd']) for (const id of known[lang]!) {
    expect(existsSync(`public/assets/voice/${lang}/${id}.mp3`), id).toBe(true);
    expect(id in (lang === 'sd' ? story : manifest), id).toBe(true);
  }
});
