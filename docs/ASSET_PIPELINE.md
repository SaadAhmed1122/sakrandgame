# Asset pipeline and performance

How models, textures and interface art get from their source into the browser, what each quality level may cost, and how to measure it. Names, sizes and rigs: [ASSET_CONTRACT.md](ASSET_CONTRACT.md). Adding things: [EXTENDING.md](EXTENDING.md).

## From source to screen

| Step | Tool | Result |
|---|---|---|
| Model | Python scripts in `scripts/blender/<group>` run by Blender 5 | `game/assets/models/*.glb` |
| Texture, sign | `scripts/tools/make_*.py` | `game/assets/textures/*.png` |
| Young man of the story | `scripts/tools/make_young_skin.py`, then `node scripts/tools/make_young.mjs`; needs `CHAR_player.glb` and `CHAR_man_a.glb` | `T_SkinYoung_*.png`, `CHAR_player_young.glb` |
| Clouds | `Blender -b --python scripts/tools/make_sky.py`; downloads to `build/skies` | `game/assets/textures/T_Sky.png` |
| Photographed surface | `.venv/bin/python scripts/tools/make_scans.py [layer]`; downloads to `build/scans` | `game/assets/textures/T_<Layer>_*.png` |
| Map | `scripts/data/compile_city.py`, then `scripts/data/place_home.py` for the family home, `place_lane.py` for its lane and `real_houses.py` for houses with real outlines; the outlines are in `reference/map-data/sakrand-buildings.json` | `game/data/city.json` |
| Pack | `node scripts/build_assets.mjs [--only=tex,geo,city]` | `public/assets` |
| Load | `src/render/files.ts`, `bins.ts`, `assetPack.ts`, `textures.ts` | geometry and one texture array |

The Blender scripts set the export options themselves, so there are no presets to keep in step: GLB, metres, Y up, forward +Z, identity rotation at the root.

### What the pack step does

- Folds every material into one array of 27 texture layers. Each vertex carries its layer, tint and roughness, so a whole building is one draw call.
- Quantises vertices (16-bit position and UV, 8-bit normal and colour), removes duplicates, sorts for the vertex cache and compresses with **Meshopt**. Draco was not added: Meshopt is already in use and its decoder is small.
- Writes textures as **WebP** in 512 and 1024 pixels, and the sign sheet in 4096, 3072 and 2048.

### Which file is loaded when

The pack step sorts models into files by use (`binOf` in `scripts/build_assets.mjs`), and `src/render/bins.ts` says which level needs which. A new kind of file needs an entry in both; `tests/render/files.test.ts` fails otherwise.

| When | Files |
|---|---|
| Before the menu | `city.json`, `manifest.json` |
| Before the game can start | `ground`, `kit`, `vehicles`, `bones`, `landmarks` (simple forms), `characters` (simple forms), the hero and the crowd in the fine or the plain body (`hero` or `hero_plain`, `people` or `people_plain`), all pictures |
| While people play | `landmarks_near` (detailed landmarks), `goods_atlas_top` (the goods at full sharpness) |

- Every `.bin` is packed with gzip. Web servers compress text but not these. The game unpacks them itself and also accepts files that are not packed.
- `manifest.json` holds the size of every file, for the loading bar. The pack step writes it last.
- Every landmark needs a `_LOD1` form and every person a `_LOD0` form; the pack step stops when one is missing.

### Texture compression

WebP is small to download but is unpacked to full size on the graphics card. The goods, banner and billboard sheets are therefore also written in the packed forms that cards read directly (`scripts/blocks.mjs`, no outside program needed): `_bc1.bin` for computers and `_etc.bin` for phones, an eighth of the memory. `src/render/blockTexture.ts` chooses the form, and the `.webp` stays for browsers that can read neither. A device downloads only one of them. The price is the download: the three sheets are 2.2 MB instead of about 1 MB, and 1.2 MB of that comes while people play. The other sheets are still WebP; packing them too is the main saving still open. KTX2 was not used because its encoder and decoder would be extra programs.

### Goods in the shops

`scripts/blender/goods` models the goods of 16 trades, photographs them with Cycles and joins the pictures to `game/assets/textures/goods_atlas.png`. Rebuild one trade with `Blender -b --python scripts/blender/goods/build.py -- shoes`, then run `node scripts/build_assets.mjs --only=tex`. Shops show the pictures on a few flat faces (`scripts/blender/buildings/stock.py`).

### Interface art

Icons are inline SVG, panels, buttons and patterns are CSS, fonts are four WOFF2 files. They stay sharp at any pixel density, so there is no icon atlas to build.

## Rigs, clips and collision

- All people share one skeleton. `scripts/build_characters.mjs` samples the clips in `CHAR_anims.glb` into `bones.bin`; the vertex shader blends two rows of that table. One body type is one instanced draw, whatever the number of people.
- Clips play **in place**. The simulation moves people, so an animation can never change the outcome of the game. There is no root motion, foot IK, cloth or ragdoll while the game runs.
- `walk`, `run`, `sprint`, `idle`, `talk`, `explain` and their variants come from recordings (D73, sources in `CREDITS.md`). `scripts/mocap/bvh.py` reads them, `fit.py` turns joints into the pose numbers of `characters/anim.py`, `extract.py` picks the moments, closes the loops and writes `scripts/blender/characters/motion.json`. That file is in git, so the recordings are only needed to choose other moments: `.venv/bin/python scripts/mocap/extract.py <folder with Male1, Male2, Female1 and style>`, then `characters/build.py -- anims` and `characters/verify.py -- measure`, which reports foot slip, open loops and feet below the ground.
- Faces: `scripts/face_codes.mjs` finds lids and lips on the full model while packing and writes how each point moves into the fourth byte of `aMat`; it stops the build if it finds no eyes or lips. `src/render/faces.ts` decides who blinks and speaks, `src/audio/loudness.ts` how wide a mouth opens. Simpler models keep lids and lips whole (`keep_features` in `people/crowd.py`).
- `src/gameplay` picks the clip (`NpcView.anim`); `src/render/peopleRenderer.ts` only plays it and fades over 0.18 s. Hits and pick-ups are decided by the simulation, not by animation events.
- Wheels, handlebars and loads are separate nodes, turned by the renderer from simulation values. `Seat_*`, `FX_*` and `Hitch` empties are attachment points.
- Collision is separate from what is drawn: boxes in `scripts/blender/*/colliders.json`. No render mesh is used for collision.

## Quality levels

Every number that differs between levels is in **`src/data/quality.ts`**. Do not add `quality === 'low'` elsewhere for a size, distance or count.

There are three levels. A fourth, "Ultra", was not added: nothing measured so far calls for it. The first level is chosen in `src/render/quality.ts` from the graphics chip, memory and processor, and the player can override it in Settings.

`PerformanceGuard` reacts while playing:

1. Under 42 frames per second in two windows running it lowers the resolution in steps, down to 70 percent. Single stalls are ignored.
2. If that is not enough, simple models are used closer to the camera (70, then 45 percent of the distance) and shadows refresh every second frame.
3. After calm seconds above 56 it goes back in reverse order. If a step up was too much, the wait doubles, so quality does not swing.
4. Below 80 percent resolution the steps after the scene (glow, rays, mirror, motion blur) are left out.
5. If the rate stays the same at the lowest step, between 27 and 42 frames, it tries the full picture once more and keeps it when nothing gets slower. Browsers limit pages to 30 frames when the battery is low.

No level changes missions, collision, input or saves. Only the number of passers-by and vehicles differs.

## Budgets and measurements

`node tests/perf/profile.mjs <low|medium|high> [--phone] [--scenes=bazaar,night] [--out=file.json] [--shots=folder]` runs the finished build through eight fixed situations: field, bazaar, walking through the bazaar, station, rain, dust storm, night and map. Run `npm run build` first, and never run two at once, since they disturb each other's timing.

Busiest scene of each level, 29 December 2026, Chrome on an Apple computer:

| | Budget | Before | After |
|---|---|---|---|
| Low, draw calls | 120 | 151 | 115 |
| Low, triangles | 210 k (was 200 k) | 241 k | 193 k |
| Low, texture memory | 75 MB (was 45 MB) | 62 MB | 42 MB |
| Medium, draw calls | 195 (was 185) | 321 | 182 |
| Medium, triangles | 350 k | 449 k | 304 k |
| Medium, texture memory | 115 MB | 142 MB | 114 MB |
| High, draw calls | 350 | 367 | 239 |
| High, triangles | 1.5 M | 779 k | 575 k |
| High, texture memory | 325 MB | 325 MB | 325 MB |

Low and medium were measured with `--phone`: a phone-sized screen and a processor slowed four times. Walking through the bazaar on medium, the processor's drawing time went from 6.6 to 4.0 ms per frame. **This is a stand-in**; see the real phone below. Graphics card times on a computer rise and fall with its clock speed, so small differences in them mean nothing.

With photographed surfaces and sky, glow, rays and mirrors (D63 to D69), busiest of a walk through the bazaar, rain, night and a fight, typical frame, always at full sharpness:

| | Draw calls | Triangles | Texture memory | Graphics card |
|---|---|---|---|---|
| Low, phone size | 117 | 196 k | 75 MB | 1.3 ms |
| Medium, phone size | 191 | 302 k | 122 MB (budget 125) | 3.1 ms |
| High | 358 (night, wet) | 772 k | 343 MB (budget 345) | 8.9 ms |

Later the same day phones got smooth edges, more pixels and contact shadows (D34, D35). Busiest scene with `--phone`:

| | Draw calls | Triangles | Texture memory | Graphics card, middle value | Size drawn |
|---|---|---|---|---|---|
| Low | 116 | 194 k | 42 MB | 0.7 to 0.85 ms (was 0.55 to 0.7) | 1055 x 487 (was 844 x 390) |
| Medium | 182 | 304 k | 114 MB | 1.9 to 2.3 ms (was 1.0 to 1.7) | 1477 x 682 (was 1266 x 585) |

After D37 to D41, busiest scene with `--phone`. Traffic is random, so counts differ a little between runs:

| | Draw calls | Triangles | Texture memory | Size drawn |
|---|---|---|---|---|
| Low | 120 | 205 k | 73 MB | 1266 x 585 |
| Medium | 191 | 292 k | 114 MB | 1477 x 682 |

### Realistic people (D70, D72)

`scripts/blender/people` makes people by family: `player` (also `man_b`, `farmer`), `man`, `woman`, `shirt`. The player comes first, because the others use its measurements; the other three can run side by side. Each takes one to two minutes:

```bash
"$BLENDER" -b --python-exit-code 1 --python scripts/blender/people/build.py -- player
.venv/bin/python scripts/blender/people/paint.py player     # the same for man, woman and shirt
.venv/bin/python scripts/blender/people/paint.py sheets     # joins the faces of the crowd, four to a picture
node scripts/build_assets.mjs --only=tex,geo
```

- Needed once: the extension MPFB 2 in Blender, and the pack `makehuman_system_assets` (CC0) unpacked in `build/makehuman`, which is not in git.
- `person.py` holds face and family of each person, `characters/cast.py` height, colours and what they carry. `crowd.py` puts a person together, `wear.py` makes caps, turbans and scarves, `beard.py` says where a beard grows, `human.py` fits the free body to our skeleton, `drape.py` cuts the clothes and `cloth.py` lets them fall, `bake.py` and `paint.py` make the pictures `T_Skin*` and `T_Suit*`.
- `T_Skin*` keeps its alpha channel: hair is cut out by it. Material kinds 17 to 19, 24 and 25 in `src/render/materials.json`.

- The simpler models keep detail where the point attribute `keep` is high: collars, borders, caps. Cloth under other cloth is removed, so it cannot come through when somebody walks.
- Look at everybody standing, walking and sitting, on low and on high, after a change.

Measured on a computer with these people, the version before in brackets:

| | Draw calls | Triangles | Texture memory | Graphics time |
|---|---|---|---|---|
| Low, phone size | 119 | 197 k | 87 MB (75) | 1.0 ms (1.0) |
| Medium, phone size | 206 (204) | 353 k (320 k) | 137 MB (122) | 3.1 ms (3.1) |
| High | 345 (351) | 1,010 k (765 k) | 403 MB (343) | up to 10.3 ms (10.6) |

On the budget phone below, low level at fixed sharpness (1254 x 444, address bar visible), two runs of each version by turns, average frames per second. "Before" already has the new main character:

| | Before | With these people |
|---|---|---|
| Walking through the bazaar | 50.8 | 55.0 |
| Station | 58.4 | 59.1 |
| Station at night | 55.4 | 57.0 |
| 30 fighters close together | 45.0 | 46.9 |

Runs differ by several frames, so this means "not slower", not "faster". The fighters stood still: a real fight with shots and smoke was not measured.

With recorded movement, blinking and speaking (D73) nothing measurable changed: on high the version before and this one draw the same at the station, in rain and at night (257, 360 and 355 draw calls; 645 k, 1,013 k and 951 k triangles), with graphics times within the spread between runs. Low 119 calls and 198 k triangles, medium 206 and 353 k.

**Movement and faces (D73) on the real budget phone** (vivo V2310, low level, sharpness fixed, against the version before, by turns; frames per second, mean):

| | Before | With D73 | Runs each |
|---|---|---|---|
| Walking in the bazaar | 50.2 | 52.6 | 4 |
| Standing in the bazaar | 57.7 | 58.0 | 4 |
| Station by day | 56.3 | 58.9 | 2 |
| Station at night | 57.2 | 56.6 | 2 |
| 30 people close by in the battle | 46.0 | 45.6 | 2 |

Runs of the same version differ by up to 5, so this means: no difference. The mouth followed the voice there with a correlation of 0.91.

**Ground cover, road edges and night lights (D78)** against the version before, by turns on a computer, not on a phone (typical draw calls / triangles / graphics time):

| | Before | With D78 |
|---|---|---|
| Low, walking in the bazaar | 118 / 202 k / 1.11 ms | 120 / 209 k / 1.14 ms |
| Low, night | 102 / 161 k / 0.98 ms | 103 / 163 k / 1.03 ms |
| Medium, walking in the bazaar | 193 / 332 k / 2.93 ms | 194 / 337 k / 2.87 ms |
| Medium, night | 163 / 260 k / 3.00 ms | 162 / 264 k / 3.12 ms |
| High, walking in the bazaar | 289 / 1,163 k / 6.43 ms | 290 / 1,179 k / 6.58 ms |
| High, rain | 366 / 763 k / 11.36 ms | 368 / 797 k / 12.41 ms |
| High, night after rain | 370 / 746 k / 10.19 ms | 371 / 779 k / 10.84 ms |

Texture memory did not change. Low is now at the edge of its budget: whatever is added next must replace something.

### On a real phone

One budget phone: vivo V2310, MediaTek MT6768, Mali-G52 MC2, 6 GB, Chrome 159, low level, over USB. Frames per second as played, with `PerformanceGuard` on:

| | Before | After |
|---|---|---|
| Standing in the bazaar | 59 | 43 to 49 |
| Walking through the bazaar | 23 to 34 | 39 to 49 |
| Walking through a street of houses | not measured | 54 |
| Driving, 60 to 105 km/h | not measured | 47 to 54 |
| Bazaar at night | not measured | 52 to 59 |
| Size drawn | fell to 574 x 203 | mostly 1135 x 506 to 1238 x 552, once 980 x 437 |

"Before" had no sun shadows, half the texture size and fewer pixels. The same build varies by several frames between runs, so compare two builds by alternating them at a fixed resolution. Other phones have not been measured; for heat see the end of this page.

### What was slow

The bottleneck was the processor preparing draw calls, not triangles or pixels.

1. **An invisible picture.** To refresh the shadows, the scene was rendered a second time into a 1 x 1 image: about 100 calls and 117,000 triangles a frame. Shadow-only models are now on their own layer (`SHADOW_LAYER`), which only the shadow camera sees.
2. **Ground hidden by fog.** Tiles are skipped where less than 0.05 percent of their colour would get through.
3. **A frozen scene.** While the game is paused or the map is open, nothing is redrawn until something changes.
4. **Sign sheets.** Medium now uses 3072 pixels and low 2048.
5. **Uploading unchanged lists.** Phone drivers copy the whole buffer. Computers hid this completely; only the real phone showed it.

### Rules that keep it fast

- Draw repeated things through `InstancePool`, with a `_LOD1` model. Pools that change every frame share one `FrameInstances` buffer. For things that stand still use `pushFixed` and `endFixed`, which upload only what changed.
- Dark borders on the ground go through `ContactShadows.add`, never a mesh of their own.
- Something that only throws a shadow goes on `SHADOW_LAYER`. Never add a second render pass for it.
- No new material for a new object: add a layer to `src/render/materials.json`.
- Free what you create. `node tests/e2e/leak.mjs` restarts the game 14 times and must show constant numbers.

**D78 and D79 on the real budget phone** (vivo V2310, low level, sharpness fixed, no power cuts, against the published version by turns, average frames per second of three runs):

| | Published | New |
|---|---|---|
| Bypass by day, 1.6 times as sharp as usual | 39.0 | 33.1 |
| Market at night, walking | 50.7 | 48.9 |

Bypass at night at normal sharpness, measured before the last saving in the ground shader: 59.1 published, 54.1 new. What cost most, in ms a frame: leaf cards of the new trees 5.1, near 0 after `thinTrees`. The ground is the most expensive surface, about 8 of 27 ms. The rest of the gap on the bypass is not explained yet.

## If something looks wrong

| Symptom | Look at |
|---|---|
| A model is missing | Browser console: `No model for ...`; then rebuild with `--only=geo` |
| White surfaces | Warning `texture ... missing` in the pack step |
| Shadows missing from one object | `castShadow`, or its layer |
| The scene stays old while paused | Set `stale` in `src/game.ts` when the change happens |
| The graphics card resets | The game saves and reloads the page by itself |

## Not done

KTX2 textures; WebGPU; streaming the city in parts; measurements on iPhones, other Android phones, Safari and Firefox.

After D43 to D47 (recorded sounds, three vehicles, four people, larger crowds), 29 December 2026, busiest of bazaar, walking, station and night:

| | Draw calls | Triangles | Texture memory | People and vehicles |
|---|---|---|---|---|
| Low, `--phone` | 119 to 121 | 201 k | 73 MB | 35 and 10 |
| Medium, computer | 191 | 273 k | 114 MB | 52 and 16 |
| High, computer | 263 | 751 k | 325 MB | 87 and 27 |

All held 60 frames per second on the computer. On a real budget phone (vivo V2310, low level, one run):

| Bazaar, standing | Bazaar, walking | Station | Houses | Driving | Night | Beside a new vehicle |
|---|---|---|---|---|---|---|
| 46 fps | 46 to 48 | 47 | 54 to 57 | 49 to 54 | 55 | 48 to 50 |

The performance guard drew the picture at 88 to 100 percent size during the run.

After D48 to D55 (street life, animals, shutters, far crowd, house fronts), 29 December 2026, busiest of bazaar, walking, station and night:

| | Draw calls | Triangles | Texture memory | People and vehicles |
|---|---|---|---|---|
| Low, `--phone` | 118 | 196 k | 73 MB | 43 and 10 |
| Medium, `--phone` | 189 | 302 k | 114 MB | 58 and 16 |
| High, computer | 266 | 746 k | 325 MB | 86 and 27 |

All held 60 frames per second on the computer. The real budget phone (vivo V2310, low level, one run each), before and after D57:

| | Bazaar, standing | Bazaar, walking | Station | Houses, walking | Driving | Night | Size drawn |
|---|---|---|---|---|---|---|---|
| D48 to D56 | 49 fps | 46 to 48 | 47 | 58 | 54 | 56 | 1135 x 506 |
| With D57 | 57 | 49 to 56 | 56 | 60 | 56 to 58 | 56 | 1290 x 576 |

Parts switched off one at a time in the bazaar, at full size, before D57: 47 fps as it was, 59 without shadows, 55 without ground, 53 without tone mapping, no gain without leaves, plaster or frozen people. The limit was the cost of each pixel.

Heat: 8 minutes of play in turn on foot and driving, on the cable at 100 percent charge, 25.0 to 27.0 degrees at the battery, 54 to 60 fps throughout and always full size. A 20 minute run was planned, but the game was paused after 8 minutes, so longer sessions are not measured.

**The bazaar with goods (D82)**, imitated phone and desktop on a computer, walk through the bazaar; before in brackets:

| Level | Draw calls | Triangles | Texture memory |
|---|---|---|---|
| Low, phone size | 120 (119) | 179 k (184 k), at most 210 k | 81 MB (88 MB) |
| Medium, phone size | 209 (199) | 329 k (297 k) | 132 MB (139 MB) |
| High | 269 (299) | 1,073 k (1,190 k) | 403 MB (410 MB) |

On the real budget phone (vivo V2310, low level, sharpness fixed, no power cuts, against the published version by turns, average frames per second of three runs):

| Walk | Published | First version of D82 |
|---|---|---|
| Covered bazaar by day | 55.0 | 50.1 |
| Covered bazaar at night | 51.2 | 44.3 |
| Main road at night | 49.5 | 48.4 |

The imitation on a computer did not show this loss. A second session, with a warmer phone and two runs of each version, compared a build in which fewer pools of light overlap in the lanes:

| Walk | Published | First version of D82 | Fewer lights |
|---|---|---|---|
| Covered bazaar by day | 45.8 and 55.2 | 49.4 and 51.8 | 50.0 and 48.8 |
| Covered bazaar at night | 45.6 and 52.2 | 43.2 and 44.6 | 49.0 and 47.6 |
| Main road at night | 41.8 and 49.4 | 49.4 and 47.6 | 45.2 and 47.0 |

The first figure of the published version is the first run of the session, which was slow in all three places. The lights cost about 4 frames per second at night. Standing still, both versions cost the phone the same to draw (day, eight measurements each: 39.5 ms published, 38.4 ms new), and no single part of the bazaar stands out. So the loss by day belongs to walking. One cause found: every third frame the shutters went through all openings of the town, and their list was sent to the graphics card again and again on the way. Now they look up the shops nearby every six metres (`src/render/shutters.ts`). A third session compared that build with the published version, after a warm-up run that does not count, four runs of each by turns:

| Walk | Published | D82 as it is now |
|---|---|---|
| Covered bazaar by day | 49.4, 48.0, 49.6, 47.6: mean 48.7 | 46.4, 51.0, 52.6, 47.2: mean 49.3 |
| Covered bazaar at night | 45.2, 46.0, 48.0, 45.8: mean 46.3 | 45.0, 49.2, 48.8, 46.8: mean 47.5 |

The difference is within chance: the full bazaar is as fast as the one before. The phone was warm (28 C) and slower than in the first session, so only figures of one session can be compared.

**Houses with real outlines (D83)**, the same budget phone, low level, 1 January 2027: the same program with the published map and with the new one, by turns, four walks of five seconds each after one round to warm up, at fixed sharpness. Pictures a second (the phone shows at most 60), with lowest and highest walk, and typical draw calls / triangles:

| Walk through the old quarter | Published map | Real outlines |
|---|---|---|
| Densest lane by day | 53.9 (49 to 57), 112 / 180 k | 55.0 (49 to 59), 102 / 202 k |
| Lane with shops by day | 59.5 (59 to 60), 100 / 146 k | 59.5 (59 to 60), 94 / 167 k |
| Southern lane by day | 59.2 (58 to 60), 100 / 143 k | 60.0 (60 to 60), 83 / 167 k |
| Lane with shops at night | 56.9 (55 to 59), 104 / 148 k | 59.7 (59 to 60), 95 / 164 k |

It runs as fast as before. One of the four measurements in the densest lane showed 214 k triangles, just above the budget of 210 k. Joining the outlines had left 1,400 wall pieces shorter than 30 cm; `smooth` in `real_houses.py` removes most of them, and a plain copy of every house is drawn far away and in the shadow map. Before both steps that lane showed up to 237 k.

**The whole town with real outlines (D84)**, on a computer (Chrome, `tests/perf/profile.mjs`), 1 January 2027, published map and new map. Typical draw calls / thousand triangles, and the highest single picture in brackets:

| Scene | Low, as a phone: published | Low: new | Medium: published | Medium: new | High: published | High: new |
|---|---|---|---|---|---|---|
| Walk through the bazaar | 122 / 182 (149 / 205) | 124 / 180 (154 / 202) | 181 / 270 (187 / 294) | 197 / 315 (204 / 353) | 286 / 1,218 (288 / 1,289) | 296 / 1,231 (300 / 1,367) |
| Station | 111 / 163 (136 / 176) | 115 / 150 (146 / 162) | 174 / 265 (174 / 265) | 175 / 221 (176 / 221) | 256 / 668 (257 / 675) | 293 / 592 (293 / 592) |
| Night | 110 / 150 (112 / 152) | 117 / 141 (118 / 141) | 182 / 255 (183 / 257) | 184 / 220 (184 / 220) | 397 / 959 (403 / 987) | 407 / 777 (409 / 785) |

Textures did not change. Shapes take 6 to 16 MB more, the map file 1.2 MB more before packing (0.4 MB more to download), and the game starts 0.1 to 0.3 seconds later. Rain, dust and night on the high level passed their budget of draw calls before this change and still do.

The edge of a square of houses is a number per level (`houseTile`): small squares draw fewer houses that nobody sees, large ones need fewer draw calls. Over 60 streets of the town on the low level, thousand triangles on average / highest, and draw calls on average: published map 126 / 187 and 101, squares of 110 m 149 / 233 and 95, squares of 60 m 131 / 205 and 100.

On the phone (vivo V2310, low level, sharpness fixed, by turns, two rounds each), 1 January 2027, **with squares of 110 m, before they became smaller**. Pictures per second, published map and new map:

| Scene | Published | New |
|---|---|---|
| Old quarter, day | 56.2, 57.7 | 50.5, 54.2 |
| Hussain lane, day | 58.7, 56.0 | 51.2, 56.0 |
| Hospital lane, day | 60.0, 59.7 | 59.0, 59.2 |
| Shop lane, night | 60.0, 60.0 | 57.5, 58.2 |
| Ride at 72 km/h, day | 59.8, 58.6 | 58.9, 58.6 |

One picture out of about 3,000 took longer than 50 ms. The menu appeared after 3.7 instead of 2.9 seconds. The smaller squares were measured together with D85, see below.

**The real places on Main Road (D85)**, on a computer (Chrome), 1 January 2027. The scenes of the table above cost the same as before. On Main Road itself, the published game and the new one (D84 and D85 together) at the same 24 points looking both ways, average and highest picture:

| | Published: draw calls | New | Published: thousand triangles | New |
|---|---|---|---|---|
| Low, day | 109 (135) | 116 (138) | 146 (199) | 157 (209) |
| Low, night | 112 (138) | 118 (142) | 142 (199) | 151 (209) |
| Medium, day | 168 (217) | 182 (234) | 241 (327) | 258 (362) |
| Medium, night | 168 (216) | 184 (235) | 232 (318) | 250 (349) |

People and traffic differ from run to run, and with them the highest picture: on the low level another run reached 213, on medium 371.

On the phone (vivo V2310, low level, sharpness fixed, 26 C), published game and new one (D84 and D85, squares of 60 m) by turns, two rounds each after a warm-up round. Pictures per second:

| Scene | Published | New |
|---|---|---|
| Old quarter, day | 52.7, 57.2 | 50.0, 53.2 |
| Hussain lane, day | 59.7, 55.5 | 58.7, 55.7 |
| Main Road market, day | 59.0, 57.0 | 55.2, 53.2 |
| Main Road market, night | 54.8, 51.2 | 48.2, 49.7 |
| Ride at 72 km/h, day | 59.7, 59.5 | 54.3, 54.5 |

The new town is 3 to 5 pictures a second slower, except in Hussain lane. Few pictures took longer than 50 ms: three on the two rides together, none elsewhere. The menu appeared after 3.5 instead of 2.9 seconds. The time goes into preparing the picture, 8.3 to 9.1 ms instead of 7.0 to 8.2: about 115 draw calls for the many kinds of shops and props, and about 18 more for the houses. The ride follows the shortest way, which is a different one on each map.

**Joined simple forms (D86)**, on a computer, 1 January 2027. The same frozen views from 14 places on every level, before and after: at most 0.2 percent of the pixels differ, nearly all of them twinkling stars, and shadows that were missing before at the edge of the shadow map. Main Road, the same 24 points, average and highest:

| | Published: draw calls | D86 | Published: thousand triangles | D86 |
|---|---|---|---|---|
| Low, day | 108 (126) | 76 (95) | 145 (190) | 138 (199) |
| Low, night | 110 (131) | 78 (99) | 141 (191) | 132 (200) |
| Medium, day | 169 (220) | about 140 (175) | 241 (341) | about 248 (360) |

Typical and highest draw calls of `tests/perf/profile.mjs` on the walk through the bazaar: low 85 (103) instead of 125 (155), medium 158 (164) instead of 206 (212), high 228 (230) instead of 292 (295). Triangles: low 170 (212), medium 337 (343), high 1,282 (1,397) thousand. Rain, dust and night on high now stay within their budget with 288 to 298 calls.

Time of the program for one picture, low level, processor slowed down six times, by turns:

| | Published | D85 | D86 |
|---|---|---|---|
| Main Road market, walking | 6.1 to 6.4 ms | 6.6 ms | 5.0 to 5.3 ms |
| Old quarter, walking | 6.0 ms | 5.8 to 5.9 ms | 4.2 to 4.4 ms |
| Ride at 72 km/h, average | 5.6 ms | 6.5 ms | 5.3 ms |
| Ride at 72 km/h, longest picture | 12.7 ms | 68.5 ms | 12.6 ms |

The longest picture of D85 was the small map painting hundreds of new houses at once. No shader is built after the game has started any more.

On the phone (vivo V2310, low level, sharpness fixed, 26 C), published game and D86 by turns, two rounds each after one warm-up round with the published game:

| Scene | Pictures per second: published | D86 | Program, ms per picture: published | D86 | Draw calls: published | D86 |
|---|---|---|---|---|---|---|
| Old quarter, day | 55.0, 50.0 | 59.0, 58.2 | 7.9, 8.3 | 6.8, 6.6 | 111 | 79 to 82 |
| Hussain lane, day | 50.5, 59.2 | 59.5, 59.7 | 7.9, 7.5 | 6.3, 6.1 | 112 to 114 | 78 to 80 |
| Main Road market, day | 60.0, 57.7 | 55.7, 60.0 | 6.4, 7.6 | 6.4, 6.0 | 103 to 106 | 85 to 90 |
| Main Road market, night | 54.7, 50.0 | 46.4, 54.5 | 7.5, 7.4 | 7.8, 6.1 | 108 to 110 | 87 to 92 |
| Ride at 72 km/h, day | 59.7, 59.8 | 59.6, 59.4 | 6.8, 6.8 | 6.1, 6.7 | 97 to 99 | 75 to 81 |

The quarter and the lane are faster than in the published game, Main Road and the ride about equal. In the night round with 46.4 the player was stopped after 15.5 m and one picture took 161 ms. The published game showed the same in its warm-up round (211 ms, 15.8 m). Seven repeats of that walk and four falls on a computer did not show it, so the cause is not known. The menu appeared after 3.7 and 4.1 seconds, in the published game after 2.8 and 2.9: the solid walls of 17,570 houses and the first houses nearby are made at the start.

## Faster first start (D88, 1 January 2027)

Empty browser cache, a line of 400 KB a second with 80 ms delay, New game pressed as soon as the menu is there. Files were sent the way the web server sends them. Computer, one run each; a phone needs longer for its own part of the work.

| Level | Menu: before | D88 | Playing: before | D88 | Loaded until playing: before | D88 |
|---|---|---|---|---|---|---|
| Low | 47.4 s | 4.5 s | 48.8 s | 24.4 s | 18.8 MB | 9.4 MB |
| Medium | not measured | 4.6 s | not measured | 29.6 s | not measured | 11.5 MB |
| High | 64.4 s | 4.6 s | 66.1 s | 44.7 s | 26.0 MB | 17.5 MB |

Most of what is left on the high level are the surface pictures in 1024 pixels (5.9 MB).

On the phone (vivo V2310, low level, over the cable, the same slow line set in the browser), one run of the published game and three of this version:

| | Published | D88 |
|---|---|---|
| Menu | 50.4 s | 4.7 to 4.8 s |
| Playing | 53.3 s | 27.0 to 27.9 s |
| First 14 seconds of play, while details arrive | 42.6 pictures a second, longest picture 67 ms | 42.1 to 46.2, longest 83 ms |

Afterwards both are equally fast (two runs each by turns): old quarter by day 56.5 to 57.5 pictures a second, shop lane at night 59.5 to 59.7, ride at 72 km/h 58.3 to 59.6. A tap on New game before the town has arrived opens full screen, and the sound runs when play begins. The photo of the loading screen is fetched ahead of the town, because that screen is now where people wait.
