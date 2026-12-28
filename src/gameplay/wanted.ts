import { HEAT, KMH } from '../data/balance';
import { CRIMES, TEXT } from './content/text';
import { distance } from './geometry';
import type { World } from './world';

export type CrimeId = keyof typeof CRIMES;
/** The police are patient with an ambulance that is on its way to or from a patient. */
const ON_CALL = 0.3;
const SPEEDING_REPEAT = 6;
/** Officers never follow into these courtyards. Nothing cools down there either, so they are no hiding place. */
const SANCTUARY = 34;

/** Heat, stars, and what happens when the police stop the player. */
export class Wanted {
  heat = 0;
  stars = 0;
  /** Seconds since any officer saw the player. */
  unseen = 0;
  /** 0..1 while the police hold the player still. */
  bust = 0;
  /** An officer has seen the player since the stars went up. Before that they are still on their way. */
  private met = false;
  private offer = 0; // seconds left to answer a bribe offer
  private speeding = 0;
  private pendingHour = false;
  private readonly sanctuaries: { x: number; z: number }[];
  private readonly bazaars: { x: number; z: number }[];

  constructor(private readonly w: World) {
    const at = (kinds: readonly string[], ids: readonly string[]): { x: number; z: number }[] =>
      w.city.json.places.filter((p) => kinds.includes(p.kind) || ids.includes(p.id)).map((p) => ({ x: p.x, z: -p.y }));
    this.sanctuaries = at(['mosque'], ['dargah']);
    this.bazaars = at(['bazaar'], []);
  }

  get evading(): boolean { return this.stars > 0 && this.unseen > 0.5; }
  get stopped(): boolean { return this.offer > 0; }
  /** Only on foot: a car on the street outside is in no courtyard. */
  get inSanctuary(): boolean {
    if (!this.w.player.view.onFoot) return false;
    const p = this.w.player.pos;
    return this.sanctuaries.some((s) => distance(s.x, s.z, p.x, p.z) < SANCTUARY);
  }

  /** Driving the ambulance of the running job. */
  private get onCall(): boolean {
    const v = this.w.player.vehicle;
    return v !== null && v.type === 'ambulance' && v === this.w.tasks.vehicle;
  }

  crime(amount: number, reason: CrimeId): void {
    if (this.stopped) return;
    this.heat = Math.min(100, this.heat + amount * this.w.scale.heat * (this.onCall ? ON_CALL : 1));
    this.unseen = 0;
    this.refresh(reason);
  }

  /** Sets the level directly, for missions. */
  setStars(stars: number, reason: CrimeId): void {
    const floor = stars > 0 ? HEAT.thresholds[stars - 1] ?? 0 : 0;
    this.heat = stars > 0 ? floor + 6 : 0;
    this.unseen = 0;
    this.refresh(reason);
  }

  clear(): void {
    this.heat = 0; this.bust = 0; this.unseen = 0;
    this.offer = 0;
    this.refresh('cleared');
  }

  step(dt: number): void {
    if (this.offer > 0) { this.stepOffer(dt); return; }
    this.watchSpeed(dt);
    if (this.stars === 0) { this.heat = Math.max(0, this.heat - dt * 0.5); this.bust = 0; return; }
    if (this.w.police.seesPlayer) { this.unseen = 0; this.met = true; } else this.unseen += dt;
    if (this.unseen > (this.met ? HEAT.evadeDelay : HEAT.arriveSeconds) && !this.inSanctuary) this.cool(dt);
    this.stepBust(dt);
  }

  answerBribe(accept: boolean): void {
    if (this.offer <= 0) return;
    this.offer = 0;
    if (!accept) { this.payFine(); return; }
    this.w.economy.take(HEAT.bribePerStar * this.stars);
    this.w.progress.add('bribes');
    if (this.w.rng.chance(HEAT.bribeChance)) {
      this.w.toast(TEXT.bribeOk, 'info');
      this.clear();
      this.w.player.release();
      return;
    }
    this.w.toast(TEXT.bribeFailed, 'bad');
    this.heat = Math.min(100, (HEAT.thresholds[Math.min(4, this.stars)] ?? 92) + 1);
    this.refresh('bribe');
    this.payFine();
  }

  private cool(dt: number): void {
    this.heat = Math.max(0, this.heat - HEAT.drain * dt);
    const before = this.stars;
    this.refresh('evaded');
    if (before > 0 && this.stars === 0) { this.heat = 0; this.w.progress.add('evaded'); this.w.toast(TEXT.evaded, 'good'); }
  }

  private refresh(reason: CrimeId): void {
    let stars = 0;
    for (const t of HEAT.thresholds) if (this.heat >= t) stars++;
    if (stars === this.stars) return;
    if (this.stars === 0) this.met = false;
    this.stars = stars;
    this.w.events.emit('starsChanged', { stars, reason: CRIMES[reason] });
  }

  private watchSpeed(dt: number): void {
    this.speeding = Math.max(0, this.speeding - dt);
    const v = this.w.player.vehicle;
    if (!v || this.speeding > 0 || Math.abs(v.speed) * KMH < HEAT.bazaarKmh) return;
    const p = v.pose;
    if (!this.bazaars.some((b) => distance(b.x, b.z, p.x, p.z) < HEAT.bazaarRadius)) return;
    if (!this.w.police.isNear(p.x, p.z, HEAT.policeNear)) return;
    this.speeding = SPEEDING_REPEAT;
    this.crime(HEAT.bazaarSpeed, 'speeding');
  }

  private stepBust(dt: number): void {
    const p = this.w.player;
    const held = this.w.police.isClose && p.speed < HEAT.bustSpeed && p.mode !== 'entering' && !this.inSanctuary;
    this.bust = held ? this.bust + dt / HEAT.bustSeconds : Math.max(0, this.bust - dt / 1.5);
    if (this.bust < 1) return;
    this.bust = 0;
    this.stopPlayer();
  }

  private stopPlayer(): void {
    this.w.player.hold();
    const amount = HEAT.bribePerStar * this.stars;
    if (this.stars <= 2 && this.w.economy.money >= amount) {
      this.offer = HEAT.bribeSeconds;
      this.w.events.emit('bribeOffer', { amount });
      return;
    }
    this.payFine();
  }

  private stepOffer(dt: number): void {
    this.offer -= dt;
    if (this.offer <= 0) { this.offer = 0; this.payFine(); }
  }

  /** The fine always settles the matter. Without the money it costs half the cash and an hour. */
  private payFine(): void {
    const fine = HEAT.finePerStar * Math.max(1, this.stars), eco = this.w.economy;
    let paid = fine;
    if (eco.money >= fine) { eco.take(fine); this.w.progress.add('fines_paid'); }
    else { paid = Math.floor(eco.money / 2); eco.take(paid); this.pendingHour = true; }
    this.w.progress.add('busted');
    this.w.events.emit('busted', { fine: paid });
    this.release();
  }

  private release(): void {
    const w = this.w;
    w.player.release();
    w.player.driving.leaveNow();
    this.clear();
    const at = w.city.placePosition('police');
    w.player.teleport(at.x, at.z, w.city.placeYaw('police'));
    if (this.pendingHour) { w.clock.advance(60); this.pendingHour = false; }
    w.police.standDown();
    w.tasks.onBusted();
  }
}
