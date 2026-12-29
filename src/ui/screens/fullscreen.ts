import type { UiContext } from '../core/types';
import { button } from '../core/dom';

export const fullscreenSupported = (): boolean => document.fullscreenEnabled === true;

async function fillScreen(): Promise<void> {
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  // Only installed apps and full-screen pages may lock the orientation; iPhones never may. Play works either way.
  const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  try { await orientation.lock?.('landscape'); } catch (err) { console.info('Orientation lock is not available', err); }
}

export async function toggleFullscreen(ctx: UiContext): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen(); else await fillScreen();
  } catch (err) {
    console.warn('Full screen was refused by the browser', err);
    ctx.announce(ctx.i18n.t('set.fullscreen_failed'));
  }
}

/** On phones the browser's bars take up to a quarter of the picture, so play starts in full screen. Call it from a tap: browsers refuse it otherwise. */
export async function playFullscreen(): Promise<void> {
  if (!fullscreenSupported() || document.fullscreenElement || !matchMedia('(pointer: coarse)').matches) return;
  try { await fillScreen(); } catch (err) { console.info('Full screen was refused; playing in the page.', err); }
}

export function fullscreenButton(ctx: UiContext): HTMLButtonElement | null {
  if (!fullscreenSupported()) return null;
  return button(ctx.i18n.t('set.fullscreen'), () => void toggleFullscreen(ctx), { kind: 'icon', icon: 'fullscreen' });
}
