import type { GameEvents } from '../core/contracts';
import { GUIDE } from '../gameplay/content/street';
import manifest from './voice_manifest.json';
import sindhi from './voice_sd.json';
import story from './voice_story_sd.json';
import urdu from './voice_ur.json';

const CLIPS: Readonly<Record<string, { ur?: number; en?: number }>> = manifest;
/** Real people, from Mozilla Common Voice: see scripts/voice/build_sindhi.py. */
const SINDHI: Readonly<Record<string, number>> = sindhi;
/** The story in Sindhi, computer generated: see scripts/voice/build_story_sd.py. */
const STORY: Readonly<Record<string, number>> = story;
/** The same for Urdu street talk: see scripts/voice/build_urdu.py. */
const URDU: Readonly<Record<string, number>> = urdu;

/** Name of the recording for a line. Must match voice_id() in scripts/voice/build_voices.py. */
export function voiceId(who: string, english: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < english.length; i++) h = Math.imul(h ^ english.charCodeAt(i), 0x01000193) >>> 0;
  return `${who}_${h.toString(16).padStart(8, '0')}`;
}

/** Seconds of the longer recording, 0 when the line has none. */
export const voiceSeconds = (id: string): number => SINDHI[id] ?? URDU[id] ?? Math.max(CLIPS[id]?.ur ?? 0, CLIPS[id]?.en ?? 0, STORY[id] ?? 0);
export const hasVoice = (id: string, lang: 'ur' | 'en' | 'sd'): boolean => (lang === 'sd' ? SINDHI[id] ?? STORY[id] ?? 0 : CLIPS[id]?.[lang] ?? (lang === 'ur' ? URDU[id] ?? 0 : 0)) > 0;

export const guideVoice = (id: GameEvents['guide']['id']): string => voiceId('gps', GUIDE[id].text.en);
