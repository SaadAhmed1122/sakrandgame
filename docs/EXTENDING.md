# File map and extension guide

| Folder | Holds | May import |
|---|---|---|
| `src/core` | Contracts between modules, event bus | nothing |
| `src/engine` | Loop, state machine, input, vehicle physics, collision, road graph, saves | core |
| `src/world` | City data queries, static colliders | core |
| `src/gameplay` | The simulation: player, traffic, people, police, missions, economy. No Three.js, no DOM | core, engine, data |
| `src/data` | Balance, shops, missions index, interface texts | core |
| `src/render` | Three.js drawing of the city and everything that moves | core |
| `src/fx`, `src/audio`, `src/ui` | Sky, weather and particles; sound; HUD, menus and touch controls | core |
| `src/game.ts` | Joins the parts; owns begin, save, retry, ending | all |
| `src/main.ts`, `src/front.ts` | The start: what loads in which order, and the menu while the town is on its way | all |
| `game/data`, `game/assets` | Compiled city, source models (GLB) and textures (PNG) | |
| `public/assets` | Packed files that the game downloads, written by `scripts/build_assets.mjs` | |
| `scripts/blender` | Blender sources of every model; `scripts/data` the map compiler | |
| `archive/godot` | The first, abandoned desktop version. Nothing uses it | |

**A mission.** Add a `MissionDef` to `src/gameplay/content/chapterN.ts`: place, giver, reward and a list of objectives (`talk`, `goto`, `enter_vehicle`, `drive_to`, `deliver`, `checkpoints`, `escort`, `photo`, `follow`, `lose_wanted`, `minigame`, ...). Missions run in list order, and the last one ends the story. Check it with `MISSION=<id> npx vitest run tests/gameplay/missions.bot`.

**A real shop or office.** Add one line to `scripts/data/shops.txt` (id, kind, latitude, longitude, names in three languages), then run `scripts/tools/make_signs.py` for its signboard, `.venv/bin/python scripts/data/compile_city.py`, `scripts/tools/check_lanes.py` and `node scripts/build_assets.mjs`. The compiler replaces the invented building at that spot and stops if there is no room. The sign atlas has 192 cells and is nearly full. New lines go at the end, or the later signs move.

**What a shop sells.** The table `src/data/shopGoods.ts` gives every signboard a trade; real shops get theirs from the name or the kind. A new trade needs a cell in the goods atlas: add it in `scripts/blender/goods/trades.py`, at the same place in `TRADES`. The covered bazaar is laid out by `scripts/data/bazaar.py`: rows without holes, neighbours that differ, stalls on bare walls.

**A shop mission.** Add it to `src/gameplay/content/shopMissions.ts`. These are open from the start and do not touch the story. Their pronunciation goes in `scripts/voice/shops.hi.txt`.

**A shop where things can be bought.** Add it to `src/data/shops.ts`. A new suit also needs its colour in `OUTFIT` in `src/render/peopleRenderer.ts`.

**A vehicle.** Add the id to `VEHICLE_IDS`, a tuning in `src/engine/tunings.ts`, camera distance in `src/render/cameraRig.ts`, paint in `src/render/entityRenderer.ts`, and the model in `scripts/blender/vehicles` (named as in `docs/ASSET_CONTRACT.md`). Then run `node scripts/build_assets.mjs`. The type checker names the other tables that need the id: balance, engine sound, wheel dust and speedometer.

**A person.** Add the id to `CHARACTER_IDS`, a description in `scripts/blender/characters/cast.py`, and places where they appear in `WALKERS` (`people.ts`), `ANCHOR_CHARS` (`anchors.ts`) and `GROUP_OF` (`content/street.ts`). Ids of women begin with `woman`. Build with `scripts/blender/characters/build.py`, check with `verify.py`, then pack.

**A recorded sound.** Add the Freesound number and the seconds to use to `scripts/audio/build_sfx.py`, run it with a folder for the downloads, and add the recording to `CREDITS.md`. Only CC0.

**Houses with real outlines.** `scripts/data/real_houses.py` replaces the invented houses of the whole map by outlines traced from aerial pictures, and writes `houses` and `yards` into the finished map. It works block by block: `house_block.py` cuts one block into houses, shops, yards and gates, `outlines.py` holds the geometry and the packed form. How many shops open in a street is in `shop_share`, which invented rows stay in `stays`, and ground that must stay free, for example in front of a new landmark or for a jump, in `COURTS` and `JUMPS`. Then run `scripts/tools/check_lanes.py`, `node scripts/build_assets.mjs --only=city` and `npx vitest run tests/world`: `reach.test.ts` walks through six quarters and finds yards that nobody can leave (`SHOW_LOST="west,north,east,south"` lists them for any area). The map starts from `compile_city.py`: on a map that already has houses the script does nothing. Read houses with `housesOf()` from `src/world/houses.ts`. Their walls, doors and windows are drawn by `src/render/houseShapes.ts` and `houseFronts.ts`, paint and things on the roof are chosen in `houseLooks.ts`, and the distant form is in `houseFar.ts`.

**Simple forms.** A shop, prop or landmark with a `_LOD1` model needs nothing else: `cityRenderer.ts` hands its places to `joinedForms.ts`, which joins them with their neighbours, so a new kind costs no extra draw call from some distance on. Its near model still does, so things that stand together should share a model. A prop whose light or movement depends on the way it faces goes into `APART`. The size of a square per level is `formTile` in `src/data/quality.ts`. Pieces of the map that never move belong into a `StillGroup` (`tiles.ts`).

**Main Road and the flyover.** `scripts/data/main_road.py` holds the real points of the street (Cinema Chowk, where the divider ends, where it is painted, where carts stand) and its measures: width, gap between the carriageways, longest stretch without a way through, distance of the pylons. It runs inside `compile_city.py` and writes `dividers` into the map; `flyover.py` writes `piers`. `scripts/blender/ground/street_parts.py` models both, `src/world/colliders.ts` makes them solid. A landmark moves to its real position with a line in `MOVES` in `compile_city.py`. Afterwards run `scripts/tools/check_lanes.py` and `npx vitest run tests/world/mainRoad.test.ts tests/gameplay/streets.test.ts`.

**A building or prop.** Build it in `scripts/blender`, place it in `scripts/data/compile_city.py`, then run the compiler, `scripts/tools/check_lanes.py` and `node scripts/build_assets.mjs`.

**A text.** Add the key to all three languages in `src/data/ui_strings.json`; a test fails if one is missing.

**Balance.** Prices, damage, police and difficulty are in `src/data/balance.ts`.

**Street life.** Hours, distances and numbers are in `src/data/streetLife.ts`. A new scene is a class with `step(dt)` and `reset()` that `StreetLife` calls. Give the people the state and home `busy`, and let them go when the player is far away. Test it in `tests/gameplay/streetLife.test.ts`.

**Plants and stones on the ground.** How much grows where is decided in `src/world/groundCover.ts`, distance and number per level are `cover` in `src/data/quality.ts`, colours and shapes the `COVER` block in `src/render/shaders.ts`. **Lights after dark** are listed in `lightsOf` in `src/render/nightLights.ts`; `lamps` in `quality.ts` limits how many are drawn.

**A carried thing.** Add the id to `CarryId` in `contracts.ts`, the model to `scripts/blender/props/living.py` and its place in the hand to `src/render/held.ts`.

**An animal beside the road.** `scripts/data/animals.py`, then as for a prop.

**The front of a house.** `front(...)` at the end of each house in `scripts/blender/buildings/houses.py`; the parts are in `frontage.py`.

**A real voice.** See [RECORDING.md](RECORDING.md).

### Add or change a spoken line

1. Write the line with `say(who, english, urdu)` in `src/gameplay/content/`.
2. Add the pronunciation in Devanagari at the same position in `scripts/voice/story.hi.txt`, `street.hi.txt` or `shops.hi.txt`. The order must match the source.
3. Run `python scripts/voice/build_voices.py kokoro.onnx voices.bin [--only=who] [--missing]` with `kokoro-onnx` installed. New characters need an entry in `CAST`.
4. Add the Sindhi sentence at the same position in `scripts/voice/story.sd.txt` (story, then street, then shops) and run `python scripts/voice/build_story_sd.py <model folder> [--only=who]` with `onnxruntime` installed. It names every word that needs a pronunciation in `sindhi_words.txt`.
5. `npx vitest run tests/gameplay/talk.test.ts` names every line without a recording.
6. `python3 scripts/voice/studio.py script` updates the lists for real speakers.

### Add a conversation to the streets

1. Pick sentences from `validated_sentences.tsv` of the Common Voice Sindhi corpus and add them to `src/gameplay/content/overheard.ts`, letter for letter.
2. Run `python scripts/voice/build_sindhi.py <corpus>/sd` (needs numpy and ffmpeg). It lists sentences it cannot find.
3. `npx vitest run tests/gameplay/gossip.test.ts`. For Urdu, add a `c(...)` entry to `OVERHEARD_UR` or `REMARKS_UR` and run `python scripts/voice/build_urdu.py <folder with the .parquet files>` (needs numpy, pyarrow and ffmpeg). It stops when no single reader has all lines of a role. Groups of people are placed by `RINGS` in `src/gameplay/anchors.ts`.

### Add a song or a station

Put the MP3 in `public/assets/music`, add its title to `src/audio/tracks.ts` (the file name is the title in lower case with underscores) and its author to `CREDITS.md` and `credits.sound_text`. A new station also needs `RADIO_STATIONS` in `playerDriving.ts` and `radio.N` in the three languages.

### Change the battle

| To change | File |
|---|---|
| Damage, recoil, magazines, healing, armour | `src/data/weapons.ts` |
| Names, weight and rarity of things | `src/data/battleItems.ts` |
| What lies where, supply crates | `src/data/lootTable.ts` |
| Circle: times, sizes, damage | `src/data/zonePhases.ts` |
| Skill and character of the computer players | `src/data/battleBots.ts` |
| Quick messages | `src/gameplay/content/battle.ts`, `scripts/voice/battle.hi.txt`, the end of `scripts/voice/story.sd.txt`; then record them like any spoken line |

`npx vitest run tests/gameplay/battle` plays twelve whole matches. `BATTLE_SEEDS=101` in front of it plays twelve others: after a change to movement or way finding run several, because a single match says little. `node tests/e2e/battle.mjs` plays a battle in the browser.
