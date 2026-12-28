/** UI sounds travel as a window event, so the UI does not need a reference to the audio module. */
export const UI_SOUND_EVENT = 'sakrand:ui-sound';
export const UI_SOUNDS = ['move', 'select', 'back', 'error', 'good', 'bat', 'crowd', 'bowled', 'splash', 'reel', 'breaker', 'trip', 'brush', 'whistle', 'bump', 'money', 'shutter', 'star'] as const;
export type UiSoundId = (typeof UI_SOUNDS)[number];

export function uiSound(id: UiSoundId): void {
  window.dispatchEvent(new CustomEvent<UiSoundId>(UI_SOUND_EVENT, { detail: id }));
}
