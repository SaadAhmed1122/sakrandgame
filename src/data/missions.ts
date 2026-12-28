import { ACTORS } from '../gameplay/content/actors';
import { CHAPTER_1 } from '../gameplay/content/chapter1';
import { CHAPTER_2 } from '../gameplay/content/chapter2';
import { CHAPTER_3 } from '../gameplay/content/chapter3';
import { CHAPTER_4 } from '../gameplay/content/chapter4';
import { CHAPTER_5 } from '../gameplay/content/chapter5';
import { CHAPTER_6 } from '../gameplay/content/chapter6';
import { CHAPTER_7 } from '../gameplay/content/chapter7';
import { SHOP_MISSIONS } from '../gameplay/content/shopMissions';
import type { ChapterDef, MissionDef } from '../gameplay/missionTypes';

export { ACTORS, SHOP_MISSIONS };

export const CHAPTERS: readonly ChapterDef[] = [
  { chapter: 1, title: { en: 'Arrival', ur: 'آمد', sd: 'آمد' } },
  { chapter: 2, title: { en: 'Bazaar Life', ur: 'بازار کی زندگی', sd: 'بازار جي زندگي' } },
  { chapter: 3, title: { en: 'Sugar Season', ur: 'گنے کا موسم', sd: 'ڪمند جي مند' } },
  { chapter: 4, title: { en: 'Heritage', ur: 'ورثہ', sd: 'ورثو' } },
  { chapter: 5, title: { en: 'University and Hospital', ur: 'یونیورسٹی اور ہسپتال', sd: 'يونيورسٽي ۽ اسپتال' } },
  { chapter: 6, title: { en: 'City in Trouble', ur: 'مشکل میں شہر', sd: 'مشڪل ۾ شهر' } },
  { chapter: 7, title: { en: 'Sakrand Festival', ur: 'سکرنڈ میلہ', sd: 'سڪرنڊ ميلو' } },
];

/** The story in order. Each mission opens the next one. */
export const MISSIONS: readonly MissionDef[] = [...CHAPTER_1, ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4, ...CHAPTER_5, ...CHAPTER_6, ...CHAPTER_7];
