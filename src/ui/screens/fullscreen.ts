import type { UiContext } from '../core/types';
import { button } from '../core/dom';

export const fullscreenSupported = (): boolean => document.fullscreenEnabled === true;

export async function toggleFullscreen(ctx: UiContext): Promise<void> {
  try {
    if (document.fullscreenElement) return void (await document.exitFullscreen());
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch (err) {
    console.warn('Full screen was refused by the browser', err);
    ctx.announce(ctx.i18n.t('set.fullscreen_failed'));
    return;
  }
  // Only installed apps and full-screen pages may lock the orientation; iPhones never may. Play works either way.
  const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  try { await orientation.lock?.('landscape'); } catch (err) { console.info('Orientation lock is not available', err); }
}

export function fullscreenButton(ctx: UiContext): HTMLButtonElement | null {
  if (!fullscreenSupported()) return null;
  return button(ctx.i18n.t('set.fullscreen'), () => void toggleFullscreen(ctx), { kind: 'icon', icon: 'fullscreen' });
}
