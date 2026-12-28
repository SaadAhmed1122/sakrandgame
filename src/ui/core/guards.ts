/** Browser gestures that would break a game: page zoom, long-press menus, text selection by drag, pull to refresh. */
export function installGuards(root: HTMLElement): void {
  const stop = (e: Event): void => e.preventDefault();
  document.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
  for (const type of ['gesturestart', 'gesturechange', 'dragstart']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  root.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  root.addEventListener('touchend', (e) => {
    // iOS zooms on a double tap outside controls even with touch-action set.
    const quick = e.timeStamp - lastTap < 320;
    lastTap = e.timeStamp;
    if (quick && e.cancelable && !(e.target instanceof Element && e.target.closest('button, input, a'))) e.preventDefault();
  }, { passive: false });
}
