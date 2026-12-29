# Battle royale: plan

A second way to play next to the story: 40 fighters, one plane, one shrinking circle, one winner. Original design: no names, weapons brands, sounds, art or interface pictures from PUBG or any other game. "Winner Winner Chicken Dinner" is an old gamblers' saying; the winner here gets **biryani** ("Winner, winner, biryani dinner").

## Decided by the owner, 29 December 2026
- **Bots first, real players next.** Bots and the player send the same `FighterCommand`, the match is repeatable from its seed, and snapshots are plain data. That is what a server needs later. Nothing online is built now, and the game says so.
- **Talking:** quick spoken messages in three languages with a mark on the map. A live microphone only later, in private rooms with a code.
- **Place:** the whole real town. Shrine and mosque courtyards are closed: no entry, no loot, bullets stop at the edge, and no circle ends there.

## Rules that stay
- The story has no guns (D5). The battle is a separate choice on the title screen and never touches a save.
- No blood, no bodies: who is out sinks down, disappears, and leaves a box. Nobody lives in the town during a match: no passers-by, no traffic, no animals that can be hit (goats and buffalo are scenery and stop no bullet).
- No minors among the fighters: the two school pupils are not used, and neither is the police.
- Weapons are generic types without maker names. Only the simulation decides hits.

## What is reused, what is new
| Existing | Use |
|---|---|
| `CollisionService` boxes, ray, `supportHeight` | bullets, sight, cover, climbing on roofs, sound through walls |
| `PeopleRenderer`, `Held`, LOD crowd | fighters and weapons |
| `Graph` with buses and strips | a new set of battle sounds; `footsteps` and `comms` buses |
| `SimulationApi`, `Game.begin`, state machine | `BattleSimulation` is a second implementation; `Game` chooses |
| Minimap tiles, screens, touch layer, i18n | battle HUD instead of the story HUD |
| Story modules | not used and not changed |

Findings of the audit: houses are solid blocks, so there are no rooms. Loot lies in lanes, beside walls, in open landmarks (family houses, workshop, station, mill, university, bus terminal) and on roofs. People had no weapon poses. The phone has about 9 ms of processor time in use and is limited by pixels.

## Files
| Owner | Files |
|---|---|
| Lead | `src/core`, `src/gameplay/battle/{types,battleSim,match,ground}.ts`, `src/render`, `src/game.ts`, `src/data/quality.ts`, voices, docs |
| A sound | `src/audio/battle/*`, wiring in `src/audio/{graph,index}.ts`, `tests/ui/battleAudio.test.ts` |
| B world and bots | `src/gameplay/battle/{zone,loot,planes}/*`, `src/data/{battleItems,lootTable,zonePhases}.ts`; wave 3 `src/gameplay/battle/bots/*`; `tests/gameplay/battle{World,Bots}.test.ts` |
| C fighting | `src/gameplay/battle/{combat,inventory,body}/*`, `src/data/weapons.ts`, `src/engine/input*.ts`, `tests/gameplay/battle{Combat,Body,Bag}.test.ts` |
| D interface | `src/ui/battle/*`, wiring in `src/ui/index.ts`, title, settings, touch, `src/fx/battle/*`, `ui_strings.json` |
| M models | `scripts/blender/characters`, `scripts/blender/props/arms.py` |
| E tests | `tests/e2e/battle.mjs`, `tests/gameplay/battleMatch.test.ts`, `tests/perf` |

The names `src/gameplay/zone`, `loot`, `ai`, `combat`, `inventory`, `player` of the brief became folders under `src/gameplay/battle`, because `src/gameplay/player.ts` already is the player of the story.

## Numbers to start with
40 fighters. First circle 650 m around a point in town, 6 phases, about 12 minutes. Walk 1.4, run 3.6, sprint 6 m/s. Health 100. Simulation of a full match at most 3 ms per step on a computer, 1.5 on average. Phone: the budgets of `ASSET_PIPELINE.md` hold in the battle too (low: 120 calls, 210 k triangles).

## Waves
0 audit, contract, this plan. 1 sound, world, models. 2 fighting, interface; lead: camera and drawing. 3 bots; lead: match loop and joining. 4 tests and repairs. 5 hand over.

## Skills
Sound and engineering: ecc:coding-standards, ecc:typescript-patterns, ecc:latency-critical-systems. Interface: impeccable:impeccable, ecc:accessibility, ecc:make-interfaces-feel-better. Models: ecc:python-patterns, ecc:blender-motion-state-inspection. Tests: ecc:browser-qa, superpowers:verification-before-completion. Repair: superpowers:systematic-debugging. Everything else that is installed (other languages and frameworks, marketing, finance, documents) does not apply.

## Not in the first version
Real players and live voice; driving vehicles in a match; squads; swimming under water; rooms inside houses.
