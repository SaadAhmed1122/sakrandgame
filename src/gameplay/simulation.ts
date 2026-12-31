import type { InputFrame, MissionListItem, SaveData, SimDeps, SimulationApi, SimView } from '../core/contracts';
import { Activities } from './activities';
import { Calls } from './calls';
import { WorldClock } from './clock';
import { Collectibles } from './collectibles';
import { TEXT } from './content/text';
import { Dialogue } from './dialogue';
import { Economy } from './economy';
import { Gossip } from './gossip';
import { isRecord } from './guards';
import { Hud } from './hud';
import { Interactions } from './interactions';
import { MissionManager } from './missionManager';
import { Parked } from './parked';
import { People } from './people';
import { Places } from './places';
import { Player } from './player';
import { Police } from './police';
import { Progress } from './progress';
import { StreetLife } from './streetLife';
import { StreetTalk } from './streetTalk';
import { TaskRunner } from './taskRunner';
import { Traffic } from './traffic';
import { VehicleCollisions } from './vehicleCollisions';
import { Vehicles } from './vehicles';
import { Wanted } from './wanted';
import { World } from './world';

/** The game begins in the lane before the family home, looking at its gate. */
const START = 'safehouse';

/** The whole game without a screen: input in, view and events out. */
export class Simulation implements SimulationApi {
  readonly view: SimView;
  /** Shared state of all modules. Tests use it; the presentation reads `view` only. */
  readonly world: World;
  private readonly parked: Parked;
  private readonly collisions: VehicleCollisions;
  private readonly hud: Hud;
  private readonly unsubscribe: (() => void)[] = [];
  private disposed = false;

  constructor(deps: SimDeps) {
    const w = this.world = new World(deps);
    w.progress = new Progress(w);
    w.economy = new Economy(w);
    w.clock = new WorldClock(w);
    w.dialogue = new Dialogue(w);
    w.vehicles = new Vehicles(w);
    w.player = new Player(w);
    w.places = new Places(w);
    w.people = new People(w);
    w.traffic = new Traffic(w);
    w.police = new Police(w);
    w.wanted = new Wanted(w);
    w.tasks = new TaskRunner(w);
    w.missions = new MissionManager(w);
    w.activities = new Activities(w);
    w.street = new StreetTalk(w);
    w.gossip = new Gossip(w);
    w.life = new StreetLife(w);
    w.calls = new Calls(w);
    w.interactions = new Interactions(w);
    w.collectibles = new Collectibles(w);
    this.parked = new Parked(w);
    this.collisions = new VehicleCollisions(w);
    this.hud = new Hud(w);
    const at = w.places.stand(START);
    w.player.teleport(at.x, at.z, w.city.placeYaw(START) + Math.PI, at.y);
    w.input.camYaw = w.player.pos.yaw;
    this.populate();
    this.view = { player: w.player.view, vehicles: w.vehicles.view, npcs: w.people.view, loose: w.life.loose, markers: this.hud.markers, hud: this.hud.view, clock: w.clock.view };
    this.refresh();
    this.listen();
  }

  step(input: InputFrame): void {
    const w = this.world, dt = w.dt;
    if (this.disposed) return;
    w.input = input;
    w.tick++; w.time += dt;
    w.player.beginTick(); w.vehicles.beginTick(); w.people.beginTick();
    w.clock.step(dt);
    if (!w.dialogue.step(dt) && input.interact) this.interact();
    w.missions.step(dt);
    w.tasks.step(dt);
    w.activities.step(dt);
    w.calls.step(dt);
    w.player.step(dt);
    w.people.step(dt);
    w.life.step(dt);
    w.gossip.step(dt);
    w.police.step(dt);
    w.traffic.step(dt);
    this.parked.step();
    w.economy.owned.step();
    w.vehicles.step(dt);
    this.collisions.step();
    w.player.lateStep();
    w.wanted.step(dt);
    w.collectibles.step(dt);
    this.refresh();
  }

  missions(): readonly MissionListItem[] { return this.world.missions.list(); }
  stats(): Readonly<Record<string, number>> { return this.world.progress.snapshot(); }

  save(): SaveData {
    const w = this.world, p = w.player.pos, c = w.clock.view, economy = w.economy.save();
    return {
      version: 1, savedAt: Date.now(), difficulty: w.difficulty,
      clock: { day: c.day, minutes: c.minutes, weather: c.weather },
      player: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, health: w.player.view.health },
      sections: {
        economy, progress: w.progress.save(), missions: w.missions.save(), activities: w.activities.save(),
        collectibles: { found: w.collectibles.save() }, seat: { owned: w.player.vehicle?.owned ?? null, radio: w.player.driving.radio },
      },
    };
  }

  load(d: SaveData): void {
    const w = this.world;
    if (d.version !== 1) throw new Error(`Cannot read save version ${String(d.version)}`);
    w.dialogue.stop(); w.tasks.stop(); w.activities.cancel(); w.police.reset(); w.wanted.clear();
    w.player.driving.leaveNow();
    w.difficulty = d.difficulty;
    w.clock.restore(d.clock);
    w.progress.load(d.sections['progress']);
    w.player.setFood(w.progress.get('food'));
    w.economy.load(d.sections['economy']);
    w.activities.load(d.sections['activities']);
    w.collectibles.load(d.sections['collectibles']);
    const p = d.player, at = w.places.free(p.x, p.z, p.y);
    w.player.teleport(at.x, at.z, p.yaw, at.y);
    w.player.view.health = Math.min(1, Math.max(0.2, p.health));
    this.populate();
    this.restoreSeat(d.sections['seat']);
    w.missions.load(d.sections['missions']);
    this.refresh();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
  }

  /** Empties and refills the streets around the player. */
  private populate(): void {
    const w = this.world;
    for (let i = w.vehicles.list.length - 1; i >= 0; i--) w.vehicles.remove(w.vehicles.list[i]!);
    this.parked.reset();
    w.traffic.prewarm();
    w.life.reset();
    w.people.prewarm();
  }

  private restoreSeat(data: unknown): void {
    if (!isRecord(data)) return;
    const w = this.world, radio = data['radio'];
    if (typeof radio === 'number') w.player.driving.radio = radio;
    const entry = w.economy.owned.entries.find((e) => e.key === data['owned']);
    if (entry) w.player.driving.takeSeat(w.economy.owned.find(entry.key) ?? w.economy.owned.show(entry));
  }

  /** The current task comes first, then whatever stands here. */
  private interact(): void {
    const w = this.world;
    if (w.tasks.minigameOpen || w.wanted.stopped) return;
    if (w.tasks.logic?.prompt) { w.tasks.logic.interact(); return; }
    w.interactions.use();
  }

  private refresh(): void { this.world.interactions.step(); this.hud.step(); }

  private listen(): void {
    const w = this.world, on = w.intents, off = this.unsubscribe;
    off.push(
      on.on('buy', ({ shop, item }) => w.economy.buy(shop, item)),
      on.on('closeShop', () => w.economy.closeShop()),
      on.on('bribe', ({ accept }) => w.wanted.answerBribe(accept)),
      on.on('minigameResult', ({ kind, success, score }) => w.tasks.onMinigame(kind, success, score)),
      on.on('answerCall', ({ accept }) => w.calls.answer(accept)),
      on.on('skipDialogue', () => w.dialogue.next()),
      on.on('takePhoto', () => this.takePhoto()),
      on.on('startMission', ({ id }) => { w.missions.start(id); }),
      on.on('abortMission', () => { if (w.activities.active) w.activities.cancel(); else w.missions.abort(); }),
      on.on('setWaypoint', (at) => this.hud.setWaypoint(at)),
    );
  }

  private takePhoto(): void {
    const w = this.world, wanted = w.tasks.objective?.type === 'photo';
    const subject = w.tasks.onPhoto(), spot = w.collectibles.onPhoto();
    if (wanted && !subject) w.toast(TEXT.photoCloser, 'info');
    w.progress.add('photos');
    w.events.emit('photo', { place: subject ?? spot });
  }
}
