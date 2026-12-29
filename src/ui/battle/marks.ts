import type { BattleView, Circle, SoundCue } from '../../core/battle';
import { degToYaw, type CityJson, type NpcView, type SimView } from '../../core/contracts';
import { YARDS } from '../../gameplay/battle/ground';
import { drawIcon, type IconName } from '../core/icons';
import { COMMS_ICON } from './items';

const TAU = Math.PI * 2;
export const BLUE = '#3a63e0', BLUE_EDGE = '#0c1c5c', WHITE = '#fffaf0', INK = '#0d1228', GOLD = '#f7c163', MADDER = '#bd3a2d', LEAF = '#2d8a6d';
export const CUE_COLOR: Readonly<Record<SoundCue['kind'], string>> = { step: '#fff3da', shot: '#ff9a86', vehicle: '#8fd6d8', explosion: '#f7c163' };
export const CUE_ICON: Readonly<Record<SoundCue['kind'], IconName>> = { step: 'step', shot: 'shot', vehicle: 'vehicle', explosion: 'explosion' };

/** From world metres to canvas pixels, turned like the camera. One object per map, changed in place. */
export class Projection {
  cx = 0; cz = 0; cos = 1; sin = 0; k = 1; mx = 0; my = 0;
  set(cx: number, cz: number, turn: number, k: number, mx: number, my: number): void { this.cx = cx; this.cz = cz; this.cos = Math.cos(turn); this.sin = Math.sin(turn); this.k = k; this.mx = mx; this.my = my; }
  px(x: number, z: number): number { return ((x - this.cx) * this.cos - (z - this.cz) * this.sin) * this.k + this.mx; }
  py(x: number, z: number): number { return ((x - this.cx) * this.sin + (z - this.cz) * this.cos) * this.k + this.my; }
}

/** The fighter whom the camera follows: the player, or the one who is watched after the end. */
export function followed(view: SimView): NpcView {
  const id = view.battle?.watching ?? null;
  if (id !== null && view.fighters) for (const f of view.fighters) if (f.id === id) return f;
  return view.player;
}

interface Yard { x: number; z: number; hw: number; hd: number; yaw: number }
const known = new WeakMap<CityJson, readonly Yard[]>();
/** Courtyards of the shrine and the mosques, as the simulation closes them. */
export function yards(json: CityJson): readonly Yard[] {
  let list = known.get(json);
  if (!list) {
    list = Object.entries(YARDS).flatMap(([asset, [half, front, back]]) => (json.instances[asset] ?? []).map(([x, y, rot, scale]) => {
      const yaw = degToYaw(rot), mid = (-(front + back) / 2) * scale;
      return { x: x + mid * Math.sin(yaw), z: -y + mid * Math.cos(yaw), hw: half * scale, hd: ((back - front) / 2) * scale, yaw };
    }));
    known.set(json, list);
  }
  return list;
}

/** What battle maps have in common. Sizes are in canvas pixels, `u` is the size of a mark. */
export class MarkPainter {
  constructor(private readonly c: CanvasRenderingContext2D, private readonly p: Projection, private readonly json: CityJson) {}

  /** A calm green with a dome: closed out of respect, not dangerous. */
  yards(u: number): void {
    const { c, p } = this;
    for (const y of yards(this.json)) {
      const x = p.px(y.x, y.z), z = p.py(y.x, y.z), sin = Math.sin(y.yaw), cos = Math.cos(y.yaw);
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = i === 0 || i === 3 ? -y.hw : y.hw, b = i < 2 ? -y.hd : y.hd, wx = y.x + a * cos + b * sin, wz = y.z - a * sin + b * cos;
        if (i) c.lineTo(p.px(wx, wz), p.py(wx, wz)); else c.moveTo(p.px(wx, wz), p.py(wx, wz));
      }
      c.closePath(); c.fillStyle = 'rgb(45 138 109 / 0.5)'; c.fill(); c.lineWidth = Math.max(1, u * 0.12); c.strokeStyle = '#14614a'; c.stroke();
      if (y.hw * p.k > u * 0.8) drawIcon(c, 'dome', x, z, u * 1.5, '#fffaf0');
    }
  }

  /** Blue veil outside the circle that hurts, white ring around the next safe one, and the way there. */
  zone(b: BattleView, atX: number, atZ: number, w: number, hgt: number, u: number): void {
    const { c, p } = this, { blue, white } = b.zone;
    c.beginPath(); c.rect(-2, -2, w + 4, hgt + 4);
    c.arc(p.px(blue.x, blue.z), p.py(blue.x, blue.z), Math.max(0, blue.r * p.k), 0, TAU, true);
    c.fillStyle = 'rgb(38 74 200 / 0.3)'; c.fill('evenodd');
    this.ring(blue, u * 0.42, BLUE_EDGE); this.ring(blue, u * 0.24, '#7f9dff');
    if (!white) return;
    this.ring(white, u * 0.4, INK); this.ring(white, u * 0.22, WHITE);
    const d = Math.hypot(atX - white.x, atZ - white.z);
    if (d <= white.r) return;
    const k = (d - white.r) / d, x = atX + (white.x - atX) * k, z = atZ + (white.z - atZ) * k;
    this.line(atX, atZ, x, z, u * 0.4, INK, false); this.line(atX, atZ, x, z, u * 0.22, WHITE, true);
  }

  private ring(o: Circle, width: number, color: string): void {
    const { c, p } = this;
    c.beginPath(); c.arc(p.px(o.x, o.z), p.py(o.x, o.z), Math.max(0, o.r * p.k), 0, TAU); c.lineWidth = Math.max(1, width); c.strokeStyle = color; c.stroke();
  }

  private line(ax: number, az: number, bx: number, bz: number, width: number, color: string, dashed: boolean): void {
    const { c, p } = this;
    c.beginPath(); c.moveTo(p.px(ax, az), p.py(ax, az)); c.lineTo(p.px(bx, bz), p.py(bx, bz));
    c.lineWidth = Math.max(1, width); c.strokeStyle = color; c.lineCap = 'round';
    if (dashed) c.setLineDash(DASH);
    c.stroke();
    if (dashed) c.setLineDash(SOLID);
  }

  planes(b: BattleView, u: number): void {
    const { c, p } = this;
    for (const f of b.planes) {
      const color = f.carrying === 'people' ? WHITE : GOLD;
      this.line(f.from.x, f.from.z, f.to.x, f.to.z, u * 0.42, INK, false); this.line(f.from.x, f.from.z, f.to.x, f.to.z, u * 0.2, color, false);
      const x = p.px(f.pose.x, f.pose.z), y = p.py(f.pose.x, f.pose.z), dx = p.px(f.to.x, f.to.z) - x, dy = p.py(f.to.x, f.to.z) - y;
      c.save(); c.translate(x, y); c.rotate(Math.atan2(dx, -dy));
      drawIcon(c, 'plane', 0, 0, u * 2.8, INK); drawIcon(c, 'plane', 0, 0, u * 2.2, color);
      c.restore();
    }
  }

  crates(b: BattleView, u: number): void {
    for (const k of b.crates) {
      if (k.kind !== 'supply' || k.opened) continue;
      this.badge(this.p.px(k.pose.x, k.pose.z), this.p.py(k.pose.x, k.pose.z), u, GOLD, k.landed ? 'crate' : 'parachute', '#24160a');
    }
  }

  pings(b: BattleView, u: number): void { for (const m of b.pings) this.badge(this.p.px(m.x, m.z), this.p.py(m.x, m.z), u, MADDER, COMMS_ICON[m.kind], WHITE); }

  /** Arcs that open towards the listener, on the side a sound came from. */
  cues(cues: readonly SoundCue[], atX: number, atZ: number, u: number): void {
    const { c, p } = this;
    for (const q of cues) {
      const x = p.px(atX + Math.sin(q.yaw) * q.metres, atZ + Math.cos(q.yaw) * q.metres), y = p.py(atX + Math.sin(q.yaw) * q.metres, atZ + Math.cos(q.yaw) * q.metres);
      c.globalAlpha = Math.min(1, 0.35 + q.strength);
      c.beginPath(); c.arc(x, y, u * 0.5, 0, TAU); c.fillStyle = INK; c.fill();
      c.beginPath(); c.arc(x, y, u * 0.34, 0, TAU); c.fillStyle = CUE_COLOR[q.kind]; c.fill();
      c.beginPath(); c.arc(x, y, u * 0.85, 0, TAU); c.lineWidth = Math.max(1, u * 0.16); c.strokeStyle = CUE_COLOR[q.kind]; c.stroke();
    }
    c.globalAlpha = 1;
  }

  private badge(x: number, y: number, u: number, fill: string, name: IconName, ink: string): void {
    const { c } = this;
    c.beginPath(); c.arc(x, y, u, 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = Math.max(1, u * 0.22); c.strokeStyle = INK; c.stroke();
    drawIcon(c, name, x, y, u * 1.4, ink);
  }

  /** The player with a cone in the direction of view. `turn`: clockwise from up. */
  me(x: number, y: number, turn: number, u: number, reach: number): void {
    const { c } = this;
    c.save(); c.translate(x, y); c.rotate(turn);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, reach, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52); c.closePath();
    c.fillStyle = 'rgb(163 43 34 / 0.3)'; c.fill(); c.lineWidth = Math.max(1, u * 0.1); c.strokeStyle = 'rgb(111 26 22 / 0.75)'; c.stroke();
    c.beginPath(); c.moveTo(0, -u * 1.25); c.lineTo(u * 0.9, u * 0.85); c.lineTo(0, u * 0.4); c.lineTo(-u * 0.9, u * 0.85); c.closePath();
    c.lineWidth = u * 0.5; c.lineJoin = 'round'; c.strokeStyle = WHITE; c.stroke(); c.fillStyle = MADDER; c.fill();
    c.restore();
  }
}
const DASH = [6, 7], SOLID: number[] = [];
