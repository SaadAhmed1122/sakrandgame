import type { MapView } from './mapView';

/** Drag to pan, pinch or wheel to zoom, tap to choose. Keys: arrows pan, + and - zoom, Enter chooses the middle. */
export function attachMapGestures(el: HTMLCanvasElement, view: MapView, onTap: (x: number, y: number) => void): void {
  const points = new Map<number, { x: number; y: number }>();
  let moved = 0, speedX = 0, speedY = 0, at = 0, pinched = false;
  const local = (e: PointerEvent | WheelEvent): { x: number; y: number } => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    view.hold(); speedX = speedY = 0; at = e.timeStamp;
    points.set(e.pointerId, local(e));
    if (points.size === 1) { moved = 0; pinched = false; } else { moved = 99; pinched = true; }
  });
  el.addEventListener('pointermove', (e) => {
    const last = points.get(e.pointerId);
    if (!last) return;
    const now = local(e);
    const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y);
      view.pan((now.x - last.x) / 2, (now.y - last.y) / 2);
      if (before > 4) view.zoom(after / before, (now.x + other.x) / 2 - el.clientWidth / 2, (now.y + other.y) / 2 - el.clientHeight / 2, true);
    } else {
      moved += Math.hypot(now.x - last.x, now.y - last.y);
      if (moved > 6) view.pan(now.x - last.x, now.y - last.y);
      const dt = Math.max(1, e.timeStamp - at) / 1000, k = Math.min(1, dt * 18);
      speedX += ((now.x - last.x) / dt - speedX) * k; speedY += ((now.y - last.y) / dt - speedY) * k; at = e.timeStamp;
    }
    points.set(e.pointerId, now);
  });
  el.addEventListener('pointerup', (e) => {
    const p = points.get(e.pointerId);
    points.delete(e.pointerId);
    if (!p || points.size) return;
    if (moved <= 6) onTap(p.x, p.y); else if (!pinched && e.timeStamp - at < 60) view.fling(speedX, speedY);
  });
  el.addEventListener('pointercancel', (e) => points.delete(e.pointerId));
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    view.zoom(Math.exp(-e.deltaY * 0.0016), p.x - el.clientWidth / 2, p.y - el.clientHeight / 2);
  }, { passive: false });
  const PAN: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
  el.addEventListener('keydown', (e) => {
    const pan = PAN[e.key];
    if (pan) view.pan(pan[0], pan[1]);
    else if (e.key === '+' || e.key === '=') view.zoom(1.4);
    else if (e.key === '-') view.zoom(1 / 1.4);
    else if (e.key === 'Enter' || e.key === ' ') onTap(el.clientWidth / 2, el.clientHeight / 2);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
}
