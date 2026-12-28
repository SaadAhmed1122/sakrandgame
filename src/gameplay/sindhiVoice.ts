import { hasVoice, voiceId } from '../data/voices';

/** The recorded Sindhi readers, see scripts/voice/build_sindhi.py. The third has read every line of the player and is nobody else. */
const TOWN = [1, 2, 4, 5] as const, PLAYER = 3;
const has = (reader: number, en: string): string | null => { const id = voiceId(`sd${reader}`, en); return hasVoice(id, 'sd') ? id : null; };

export const playerVoice = (en: string): string => voiceId(`sd${PLAYER}`, en);

/** The recording for person `id`, in a voice that `other` does not use. */
export function sindhiVoice(en: string, id: number, other?: number): string {
  const n = TOWN.length, first = (k: number): number => k % n;
  // Both sides must come to the same result, so the lower id chooses first.
  const clash = other !== undefined && first(other) === first(id), mine = clash && id > other ? (first(id) + 1) % n : first(id);
  const theirs = other === undefined ? -1 : clash && other > id ? (first(other) + 1) % n : first(other);
  for (let i = 0; i < n; i++) {
    const k = (mine + i) % n, clip = k === theirs ? null : has(TOWN[k]!, en);
    if (clip) return clip;
  }
  return voiceId(`sd${TOWN[mine]!}`, en);
}
