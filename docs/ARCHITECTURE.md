# Sakrand City: architecture (web, contract v2)

Authority: `docs/DECISIONS.md`, then `src/core/contracts.ts`, then this file.

## Layers
```
core  <-  engine  <-  gameplay                 (no Three.js, no DOM, runs in Node)
core  <-  world (city data, colliders)         (no Three.js in cityData.ts, colliders.ts)
core  <-  render, fx                           (Three.js; read SimView, never write it)
core  <-  ui, audio                            (DOM / Web Audio; read snapshots, listen to events, send intents)
main.ts wires everything; front.ts shows the menu while the town is still loading
```
- UI, FX and audio never call into the simulation except the pure queries `missions()` and `stats()`. They send `Intents`.
- Balance numbers live in `src/data/*.ts` or `.json`.
- Files under 400 lines, functions under 50. No `any`. Errors are reported, never swallowed.
- Hot paths do not allocate: reuse arrays, poses and vectors; pool entities.

## Ownership
| Agent | Files |
|---|---|
| Orchestrator | `src/core`, `src/world`, `src/render`, `src/main.ts`, `src/front.ts`, `index.html`, `scripts/build_assets.mjs`, `scripts/data`, `public/` assets |
| B Engine | `src/engine`, `tests/engine` |
| C Gameplay | `src/gameplay`, `src/data/missions.ts`, `src/data/balance.ts`, `src/data/shops.ts`, `tests/gameplay` |
| D UI, FX, audio | `src/ui`, `src/fx`, `src/audio`, `src/data/ui_strings.json`, `public/photos` |
| E QA | `tests/e2e`, `tests/system` |
| F1, F2, G1, G2 | Blender scripts and models, see `ASSET_CONTRACT.md` |

## Loop
`engine/loop.ts`: one `requestAnimationFrame`, fixed 60 Hz steps, at most 4 per frame, leftover time dropped. Rendering interpolates `Pose` with `alpha`. While PAUSED or hidden, no simulation steps run; the renderer may keep drawing.

## State machine
`engine/stateMachine.ts` enforces `TRANSITIONS` and emits `stateChanged`. Being stopped by police or passing out is a respawn inside PLAYING. GAME_OVER is only for a failed mission and offers retry or menu. Starting or restarting disposes the `Simulation` and builds a new one; scenery is stateless and survives.

## Module APIs beyond contracts.ts
```ts
// engine (B)
createLoop(o: { step(): void; render(alpha: number, dt: number): void }): { start(): void; stop(): void; setSimulating(on: boolean): void }
createStateMachine(events: Bus<GameEvents>): { readonly state: GameStateId; go(to: GameStateId): boolean }
createCollision(): CollisionService                      // spatial hash of oriented boxes
createRoadGraph(city: CityJson): RoadGraphService
createSettings(storage: Storage | null, events: Bus<GameEvents>): SettingsService
createSaves(storage: Storage | null): SaveService        // slots 0 (auto) to 3, versioned, tolerant of corrupt data
class InputManager {                                     // keyboard, mouse, gamepad, touch
  constructor(target: HTMLElement, settings: SettingsService)
  sample(camYaw: number): InputFrame                     // one tick, consumes edges
  consumeLook(): { dx: number; dy: number }              // radians
  consumeZoom(): number
  readonly touch: TouchState                             // written by the touch UI, see below
  setEnabled(on: boolean): void
  readonly lastDevice: 'keyboard' | 'gamepad' | 'touch'
  onAction(name: 'pause' | 'map' | 'phone' | 'camera' | 'photo', fn: () => void): () => void
  hint(action: string): string                           // "E", "X", or "" on touch
  rebind(action: string, code: string): boolean; bindings(): Record<string, string>
}
interface TouchState { moveX: number; moveY: number; steer: number; throttle: number; brake: number; handbrake: boolean; horn: boolean; sprint: boolean; addLook(dx: number, dy: number): void; press(action: 'jump' | 'interact' | 'enterExit' | 'lights' | 'radioNext' | 'crouch'): void; tap(action: 'pause' | 'map' | 'phone' | 'camera' | 'photo'): void }
class VehicleBody {                                      // engine/vehicleBody.ts, arcade dynamics in 2.5D
  constructor(type: VehicleId, x: number, z: number, yaw: number, city: CityService, collision: CollisionService)
  readonly pose: Pose; readonly trailer: Pose | null
  speed: number; steer: number; wheelSpin: number; rpm: number; onGround: boolean
  step(c: { throttle: number; brake: number; steer: number; handbrake: boolean }, grip: number): { impulse: number; x: number; z: number } | null
  teleport(x: number, z: number, yaw: number): void
  applyImpulse(ix: number, iz: number, atX: number, atZ: number): void
}
TUNINGS: Record<VehicleId, VehicleTuning>                // engine/tunings.ts: mass, size, wheelbase, top speed, ...

// gameplay (C)
class Simulation implements SimulationApi { constructor(deps: SimDeps) }

// ui, fx, audio (D)
createUi(o: { root: HTMLElement; city: CityService; settings: SettingsService; saves: SaveService; input: InputManager; sim(): SimulationApi | null }): { update(dt: number, camYaw: number): void }
createFx(o: { scene: THREE.Scene; settings: SettingsService; quality(): Quality }): { update(dt: number, camera: THREE.PerspectiveCamera, view: SimView | null): void; shake(): THREE.Vector3; readonly env: FxEnvironment }
interface FxEnvironment { sunDir: THREE.Vector3; night: number; wetness: number; wind: number; outage: boolean; fogColor: THREE.Color; dustTint: number }  // render/ materials read this
createAudio(o: { settings: SettingsService; city: CityService }): { unlock(): void; update(dt: number, view: SimView | null, camX: number, camZ: number, camYaw: number): void; ui(id: 'move' | 'select' | 'back' | 'error'): void; setRadio(station: number): void }

// render (Orchestrator)
CityRenderer, EntityRenderer, CameraRig, materials
```

## Battle mode

`Game.begin` builds either `Simulation` (story) or `createBattle` (`src/gameplay/battle/index.ts`). Both are a `SimulationApi`; `view.battle` is set only in a battle, and camera, drawing, sound, effects and interface switch on it. The contract is `src/core/battle.ts`.

- `Match` (arena.ts) holds fighters, random numbers and the parts `zone`, `loot`, `planes`, `combat`, `body`, `bots`. They know each other only through `battle/types.ts`.
- Everybody acts through a `FighterCommand`: the player from the input, a computer player from `bots`, later a person over a network. Same seed and same commands give the same match.
- `AIM` defines the line of the crosshair once, for the camera and for the bullets.
- One `noise` event feeds the sound, the ring on the screen and the ears of the computer players.
- `ClosedGround` keeps everybody and every bullet out of the courtyards.
- `BattleSimulation.save` throws; `Game.save` returns early in a battle.
- Fighters are drawn by `PeopleRenderer`; `Gear` places weapons and armour on the bones; the fourth value of `aAnim` bends the upper body; all loot is one mesh (`LootMesh`).

## Budgets
Draw calls, triangles, memory and how they are measured: [ASSET_PIPELINE.md](ASSET_PIPELINE.md). Every number per quality level: `src/data/quality.ts`. Simulation step: 3 ms or less.

Download until the game can be played: 9.4 MB on low, 11.5 MB on medium, 17.5 MB on high; the menu needs 1.7 MB (D88).
