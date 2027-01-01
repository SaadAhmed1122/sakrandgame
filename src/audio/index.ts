import type { CityService, CollisionService, GameEvents, GameStateId, SettingsService, SimView } from '../core/contracts';
import { events, intents } from '../core/bus';
import { VEHICLES } from '../data/balance';
import { guideVoice, pauseAfter } from '../data/voices';
import { UI_SOUND_EVENT, type UiSoundId } from '../ui/core/sound';
import { Ambience } from './ambience';
import { BattleSounds } from './battle';
import { VehicleSounds } from './engines';
import { Graph, Listener } from './graph';
import { Instruments } from './instruments';
import { HELD_HORN, OneShots } from './oneshots';
import { SongPlayer } from './player';
import { RecordedPlayer } from './recorded';
import { STATIONS } from './songs';
import { ARTIST, RECORDED, STROLL, THEME } from './tracks';
import { Voices } from './voice';

export interface GameAudio {
  /** Call from a tap or key press. */
  unlock(): void;
  /** `camY` is only needed in a battle; without it the head of the player is used. */
  update(dt: number, view: SimView | null, camX: number, camZ: number, camYaw: number, camY?: number): void;
  ui(id: 'move' | 'select' | 'back' | 'error'): void;
  /** How open mouths are right now, from the voices that play. */
  readonly mouths: { readonly line: number | null; readonly street: number | null };
  /** 0 is off, 1 to 4 are the stations. The vehicle's own radio takes over again when it changes. */
  setRadio(station: number): void;
}

/** With `collision`, walls muffle the sounds of a battle. */
export interface AudioOptions { settings: SettingsService; city: CityService; collision?: CollisionService; /** Where the game is when the sound begins. */ state?: GameStateId }

/** Everything that needs a running AudioContext. */
class Engine {
  readonly shots: OneShots;
  readonly ear = new Listener();
  private readonly vehicles: VehicleSounds;
  private readonly ambience: Ambience;
  readonly voices: Voices;
  readonly battle: BattleSounds;
  /** Station 4: the tunes written for the game, played live. */
  private readonly folk: SongPlayer;
  readonly radio: RecordedPlayer;
  readonly score: RecordedPlayer;
  private title = '';
  private talkUntil = 0;

  constructor(readonly graph: Graph, o: AudioOptions, phone: boolean) {
    const { settings, city } = o;
    this.voices = new Voices(graph, this.ear, () => settings.value);
    this.shots = new OneShots(graph, this.ear);
    this.battle = new BattleSounds({ graph, events, voices: this.voices, collision: o.collision ?? null, limit: phone ? 14 : 28, calm: () => settings.value.reducedMotion });
    this.vehicles = new VehicleSounds(graph, this.ear, phone ? 4 : 7, (v) => this.shots.hoof(v.pose.x, v.pose.z));
    this.ambience = new Ambience(graph, this.ear, this.shots, city);
    this.folk = new SongPlayer(graph, new Instruments(graph), STATIONS.flat(), 'radio', false);
    this.radio = new RecordedPlayer(graph, 'radio');
    this.score = new RecordedPlayer(graph, 'music');
  }

  talk(seconds: number): void { this.talkUntil = this.graph.ctx.currentTime + seconds; }

  update(dt: number, view: SimView | null, menu: boolean, radio: number): void {
    const t = this.graph.ctx.currentTime;
    this.vehicles.update(view, dt);
    // Nobody lives in the town during a battle: no crowd, no music between the player and the steps of others.
    const fight = Boolean(view?.battle);
    this.ambience.update(fight ? null : view, dt);
    this.graph.echo.gain.setTargetAtTime(fight ? 0.12 : 0.05 + this.ambience.enclosed * 0.3, t, 0.4);
    const driving = Boolean(view?.hud.vehicle);
    this.radio.play(view && radio > 0 ? RECORDED[radio - 1] ?? null : null, 0.9);
    this.folk.play(view !== null && radio === RECORDED.length + 1);
    this.folk.update();
    // On foot the music stays behind the sounds of the street.
    this.score.play(menu ? THEME : view && !driving && !fight ? STROLL : null, menu ? 0.9 : 0.5);
    this.announce(radio > RECORDED.length ? { title: this.folk.title, artist: 'Sakrand City' } : driving && radio > 0 && this.radio.now ? { title: this.radio.now.title, artist: ARTIST } : null);
    this.graph.duck.gain.setTargetAtTime(this.ambience.prayer ? 0.12 : t < this.talkUntil || this.voices.speaking ? 0.28 : 1, t, this.ambience.prayer ? 1.5 : 0.25);
  }

  next(radio: number): void { if (radio > RECORDED.length) this.folk.skip(); else if (radio > 0) this.radio.next(); else this.score.next(); }

  private announce(song: GameEvents['nowPlaying']): void {
    const title = song?.title ?? '';
    if (title === this.title) return;
    this.title = title;
    events.emit('nowPlaying', song);
  }
}

class GameSound implements GameAudio {
  private engine: Engine | null = null;
  private state: GameStateId;
  private station: number | null = null;
  private lastVehicleRadio = -1;
  private broken = false;
  private talking = false; private line = 0; private ringing = false; private ringIn = 0; private radioNow = 0;
  /** Its horn sounds for as long as it is held, see VehicleSounds. */
  private ownVehicle: number | null = null;
  /** The player sits in something with doors. */
  private cabin = false;
  private readonly phone = matchMedia('(pointer: coarse)').matches;

  constructor(private readonly o: AudioOptions) {
    this.state = o.state ?? 'BOOT';
    window.addEventListener(UI_SOUND_EVENT, (e) => this.shot((e as CustomEvent<UiSoundId>).detail));
    document.addEventListener('visibilitychange', () => this.power());
    events.on('settingsChanged', () => this.engine?.graph.volumes(o.settings.value));
    events.on('stateChanged', (e) => { this.state = e.to; });
    this.listen();
  }

  private listen(): void {
    const near = (fn: (s: OneShots) => void): void => { if (this.engine && this.running) fn(this.engine.shots); };
    events.on('collision', (e) => near((s) => s.collision(e.x, e.z, e.impulse)));
    events.on('knockdown', (e) => near((s) => s.thud(e.x, e.z)));
    events.on('streetSound', (e) => near((s) => s.bat(e.x, e.z)));
    events.on('footstep', (e) => near((s) => s.footstep(e.x, e.z, e.surface, e.run)));
    events.on('horn', (e) => near((s) => { if (e.id !== this.ownVehicle || HELD_HORN[e.type] === undefined) s.horn(e.x, e.z, e.type, e.id); }));
    events.on('playerVehicle', (e) => { const closed = e.type ? !VEHICLES[e.type].open : this.cabin; this.cabin = e.type !== null && closed; if (closed) near((s) => s.door()); });
    events.on('fireworks', (e) => near((s) => s.firework(e.x, e.z)));
    events.on('dialogue', (e) => this.dialogue(e));
    events.on('speech', (e) => { if (this.running) this.engine!.voices.shout(e.voice, e.x, e.z); });
    events.on('overheard', (e) => { if (this.running) this.engine!.voices.overhear(e); });
    events.on('guide', (e) => { const v = this.running ? this.engine!.voices : null; if (v && !this.talking && this.o.settings.value.guide) v.say(guideVoice(e.id), false, () => undefined); });
    events.on('call', (e) => { this.ringing = Boolean(e); this.ringIn = 0; });
    events.on('worldReset', () => { this.ringing = false; this.engine?.voices.stop(); this.engine?.voices.overhear(null); this.engine?.battle.leave(); });
    intents.on('nextTrack', () => this.engine?.next(this.radioNow));
  }

  /** The conversation moves on when the voice has finished, not when a clock says so. */
  private dialogue(e: GameEvents['dialogue']): void {
    const voices = this.engine?.voices;
    this.talking = e !== null;
    if (!voices) return;
    if (!e) { voices.stop(); return; }
    if (this.o.settings.value.voiceLang === 'off') { voices.stop(); this.engine!.talk(e.seconds); return; }
    const line = ++this.line;
    voices.say(e.voice, e.phone, () => { setTimeout(() => { if (line === this.line && this.talking && this.state === 'PLAYING') intents.emit('skipDialogue', {}); }, pauseAfter(e.text.en) * 1000); });
    voices.prepare(e.next);
  }

  private get running(): boolean { return this.engine?.graph.ctx.state === 'running'; }

  unlock(): void {
    if (this.broken) return;
    if (!this.engine) {
      try {
        this.engine = new Engine(new Graph(this.phone ? 14 : 28), this.o, this.phone);
        this.engine.graph.volumes(this.o.settings.value);
      } catch (err) {
        this.broken = true;
        console.error('Sound is not available in this browser; the game continues without it', err);
        return;
      }
    }
    this.power();
  }

  /** Runs only while the page can be heard. */
  private power(): void {
    const ctx = this.engine?.graph.ctx;
    if (!ctx || ctx.state === 'closed') return;
    const want = document.hidden ? 'suspended' : 'running';
    const e = this.engine!;
    for (const p of [e.radio, e.score]) if (document.hidden) p.suspend(); else p.resume();
    if (ctx.state === want) return;
    (document.hidden ? ctx.suspend() : ctx.resume()).catch((err: unknown) => console.warn(`Could not switch sound to ${want}`, err));
  }

  readonly mouths: { line: number | null; street: number | null } = { line: null, street: null };
  private shot(id: UiSoundId): void { if (this.running) this.engine!.shots.ui(id); }
  ui(id: 'move' | 'select' | 'back' | 'error'): void { this.shot(id); }
  setRadio(station: number): void { this.station = station; }

  update(dt: number, view: SimView | null, camX: number, camZ: number, camYaw: number, camY?: number): void {
    const { engine } = this;
    if (!engine || !this.running) return;
    engine.ear.x = camX; engine.ear.z = camZ; engine.ear.yaw = camYaw;
    this.ownVehicle = view?.player.vehicleId ?? null;
    const own = view?.hud.vehicle?.radio ?? 0;
    if (own !== this.lastVehicleRadio) { this.lastVehicleRadio = own; this.station = null; }
    this.radioNow = view?.hud.vehicle ? this.station ?? own : 0;
    engine.voices.hold(this.state === 'PAUSED'); engine.voices.follow(dt); this.mouths.line = engine.voices.mouth.open; this.mouths.street = engine.voices.streetMouth.open;
    if (this.ringing && view && (this.ringIn -= dt) <= 0) { this.ringIn = 2.6; engine.shots.ring(); }
    const menu = this.state === 'MENU' || this.state === 'LOADING';
    engine.battle.update(dt, view, camX, camY ?? (view ? view.player.pose.y + 1.6 : 0), camZ, camYaw, menu ? 0 : this.state === 'PAUSED' ? Infinity : 6);
    engine.update(dt, view, menu || this.state === 'VICTORY', this.radioNow);
  }
}

export function createAudio(o: AudioOptions): GameAudio { return new GameSound(o); }
