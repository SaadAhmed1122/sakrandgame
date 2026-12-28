const MIN = 0.045, MAX = 3.6, FRICTION = 5, EASE = 14;

/** Keeps the edge of the world at the edge of the picture, or the world in the middle when all of it fits. */
const inside = (v: number, from: number, to: number, half: number): number => (to - from <= half * 2 ? (from + to) / 2 : Math.min(to - half, Math.max(from + half, v)));

/** Pan and zoom state, in CSS pixels and metres. Zooming eases and a flick glides, unless motion is reduced. */
export class MapView {
  scale = 0.42; dirty = true;
  /** Size of the canvas in CSS pixels. */
  w = 0; h = 0;
  private goal = 0.42; private atX = 0; private atY = 0; private vx = 0; private vy = 0;
  private to: { x: number; z: number } | null = null;
  constructor(public x: number, public z: number, private readonly bounds: readonly number[], private readonly still: boolean) {}

  pan(dx: number, dy: number): void { this.to = null; this.move(dx, dy); }

  /** Let go while moving: pixels per second. */
  fling(vx: number, vy: number): void { if (!this.still) { this.vx = vx; this.vy = vy; } }
  hold(): void { this.vx = this.vy = 0; }

  /** Zoom about a point given relative to the middle of the canvas. */
  zoom(factor: number, atX = 0, atY = 0, now = false): void {
    this.to = null;
    this.goal = Math.min(MAX, Math.max(MIN, this.goal * factor)); this.atX = atX; this.atY = atY;
    if (now || this.still) this.apply(this.goal);
    this.dirty = true;
  }

  /** Glide to a place. */
  show(x: number, z: number, scale = this.goal): void {
    this.hold();
    this.goal = Math.min(MAX, Math.max(MIN, scale)); this.atX = this.atY = 0;
    if (this.still) { this.x = x; this.z = z; this.scale = this.goal; } else this.to = { x, z };
    this.dirty = true;
  }

  resize(w: number, h: number): void { this.w = w; this.h = h; this.move(0, 0); }

  step(dt: number): void {
    const k = 1 - Math.exp(-dt * EASE);
    if (Math.abs(this.goal / this.scale - 1) > 0.002) this.apply(this.scale * (this.goal / this.scale) ** k);
    if (this.to) {
      const k2 = 1 - Math.exp(-dt * 7);
      this.x += (this.to.x - this.x) * k2; this.z += (this.to.z - this.z) * k2;
      const { x, z } = this;
      this.move(0, 0);
      // Arrived, or as near as the edge of the map allows.
      if (Math.hypot(this.to.x - x, this.to.z - z) * this.scale < 0.5 || Math.hypot(this.x - x, this.z - z) * this.scale > 0.5) this.to = null;
    }
    if (Math.hypot(this.vx, this.vy) > 12) { this.move(this.vx * dt, this.vy * dt); const f = Math.exp(-dt * FRICTION); this.vx *= f; this.vy *= f; } else this.hold();
  }

  private apply(next: number): void {
    this.x += this.atX / this.scale - this.atX / next;
    this.z += this.atY / this.scale - this.atY / next;
    this.scale = next;
    this.move(0, 0);
  }

  private move(dx: number, dy: number): void {
    const [x0, y0, x1, y1] = this.bounds as [number, number, number, number];
    this.x = inside(this.x - dx / this.scale, x0, x1, this.w / 2 / this.scale);
    this.z = inside(this.z - dy / this.scale, -y1, -y0, this.h / 2 / this.scale);
    this.dirty = true;
  }
}
