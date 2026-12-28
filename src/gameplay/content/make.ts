import type { Localized } from '../../core/contracts';
import type { LineDef } from '../missionTypes';
import sindhi from './sindhi.json';

const SINDHI: Readonly<Record<string, string>> = sindhi;

/** English, Urdu and Sindhi text for titles and objectives. */
export const t = (en: string, ur: string, sd: string): Localized => ({ en, ur, sd });
/** One spoken line in English and Urdu. Its Sindhi text comes from scripts/voice/story.sd.txt. */
export const say = (who: string, en: string, ur: string): LineDef => ({ who, text: { en, ur, ...(SINDHI[en] ? { sd: SINDHI[en] } : {}) } });
