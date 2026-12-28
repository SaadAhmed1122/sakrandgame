# Asset pipeline and performance

How models, textures and interface art get from their source into the browser, what each quality level may cost, and how to measure it. Names, sizes and rigs: [ASSET_CONTRACT.md](ASSET_CONTRACT.md). Adding things: [EXTENDING.md](EXTENDING.md).

## From source to screen

| Step | Tool | Result |
|---|---|---|
| Model | Python scripts in `scripts/blender/<group>` run by Blender 5 | `game/assets/models/*.glb` |
| Texture, sign | `scripts/tools/make_*.py` | `game/assets/textures/*.png` |
| Map | `scripts/data/compile_city.py` | `game/data/city.json` |
| Pack | `node scripts/build_assets.mjs [--only=tex,geo,city]` | `public/assets` |
| Load | `src/render/assetPack.ts`, `textures.ts` | geometry and one texture array |

The Blender scripts set the export options themselves, so there are no presets to keep in step: GLB, metres, Y up, forward +Z, identity rotation at the root.

### What the pack step does

- Folds every material into one array of 27 texture layers. Each vertex carries its layer, tint and roughness, so a whole building is one draw call.
- Quantises vertices (16-bit position and UV, 8-bit normal and colour), removes duplicates, sorts for the vertex cache and compresses with **Meshopt**. Draco was not added: Meshopt is already in use and its decoder is small.
- Writes textures as **WebP** in 512 and 1024 pixels, and the sign sheet in 4096, 3072 and 2048.

### Texture compression

WebP is small to download but is unpacked to full size on the graphics card. KTX2 with Basis Universal would keep textures compressed there too, and is the main saving still open, mostly for the high level (325 MB). It is **not implemented**: no encoder is installed. Plain ASTC or BC files were rejected because they would make the download larger and need one set per kind of device.

### Interface art

Icons are inline SVG, panels, buttons and patterns are CSS, fonts are four WOFF2 files. They stay sharp at any pixel density, so there is no icon atlas to build.

## Rigs, clips and collision

- All people share one skeleton. `scripts/build_characters.mjs` samples the clips in `CHAR_anims.glb` into `bones.bin`; the vertex shader blends two rows of that table. One body type is one instanced draw, whatever the number of people.
- Clips play **in place**. The simulation moves people, so an animation can never change the outcome of the game. There is no root motion, retargeting, facial animation, foot IK, cloth or ragdoll.
- `src/gameplay` picks the clip (`NpcView.anim`); `src/render/peopleRenderer.ts` only plays it and fades over 0.18 s. Hits and pick-ups are decided by the simulation, not by animation events.
- Wheels, handlebars and loads are separate nodes, turned by the renderer from simulation values. `Seat_*`, `FX_*` and `Hitch` empties are attachment points.
- Collision is separate from what is drawn: boxes in `scripts/blender/*/colliders.json`. No render mesh is used for collision.

## Quality levels

Every number that differs between levels is in **`src/data/quality.ts`**. Do not add `quality === 'low'` elsewhere for a size, distance or count.

There are three levels. A fourth, "Ultra", was not added: nothing measured so far calls for it. The first level is chosen in `src/render/quality.ts` from the graphics chip, memory and processor, and the player can override it in Settings.

`PerformanceGuard` reacts while playing:

1. Under 42 frames per second it lowers the resolution in steps, down to 55 percent.
2. If that is not enough, simple models are used closer to the camera (70, then 45 percent of the distance) and shadows refresh every second frame.
3. After 9 calm seconds above 57 it goes back in reverse order. If a step up was too much, the wait doubles, so quality does not swing.

No level changes missions, collision, input or saves. Only the number of passers-by and vehicles differs.

## Budgets and measurements

`node tests/perf/profile.mjs <low|medium|high> [--phone] [--out=file.json] [--shots=folder]` runs the finished build through eight fixed situations: field, bazaar, walking through the bazaar, station, rain, dust storm, night and map. Run `npm run build` first, and never run two at once, since they disturb each other's timing.

Busiest scene of each level, 29 December 2026, Chrome on an Apple computer:

| | Budget | Before | After |
|---|---|---|---|
| Low, draw calls | 120 | 151 | 115 |
| Low, triangles | 200 k | 241 k | 193 k |
| Low, texture memory | 45 MB | 62 MB | 42 MB |
| Medium, draw calls | 185 | 321 | 182 |
| Medium, triangles | 350 k | 449 k | 304 k |
| Medium, texture memory | 115 MB | 142 MB | 114 MB |
| High, draw calls | 350 | 367 | 239 |
| High, triangles | 1.5 M | 779 k | 575 k |
| High, texture memory | 325 MB | 325 MB | 325 MB |

Low and medium were measured with `--phone`: a phone-sized screen and a processor slowed four times. Walking through the bazaar on medium, the processor's drawing time went from 6.6 to 4.0 ms per frame. **This is a stand-in. Nothing has been measured on a real phone.** Graphics card times on a computer rise and fall with its clock speed, so small differences in them mean nothing.

### What was slow

The bottleneck was the processor preparing draw calls, not triangles or pixels.

1. **An invisible picture.** To refresh the shadows, the scene was rendered a second time into a 1 x 1 image: about 100 calls and 117,000 triangles a frame. Shadow-only models are now on their own layer (`SHADOW_LAYER`), which only the shadow camera sees.
2. **Ground hidden by fog.** Tiles are skipped where less than 0.05 percent of their colour would get through.
3. **A frozen scene.** While the game is paused or the map is open, nothing is redrawn until something changes.
4. **Sign sheets.** Medium now uses 3072 pixels and low 2048.

### Rules that keep it fast

- Draw repeated things through `InstancePool`, with a `_LOD1` model.
- Something that only throws a shadow goes on `SHADOW_LAYER`. Never add a second render pass for it.
- No new material for a new object: add a layer to `src/render/materials.json`.
- Free what you create. `node tests/e2e/leak.mjs` restarts the game 14 times and must show constant numbers.

## If something looks wrong

| Symptom | Look at |
|---|---|
| A model is missing | Browser console: `No model for ...`; then rebuild with `--only=geo` |
| White surfaces | Warning `texture ... missing` in the pack step |
| Shadows missing from one object | `castShadow`, or its layer |
| The scene stays old while paused | Set `stale` in `src/game.ts` when the change happens |
| The graphics card resets | The game saves and reloads the page by itself |

## Not done

KTX2 textures; WebGPU; streaming the city in parts; real phones, Safari and Firefox.
