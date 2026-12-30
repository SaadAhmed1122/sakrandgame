# Sakrand City: rules for AI assistants

An open-world browser game (TypeScript, Three.js, Vite, no server) for desktops and phones, set in the real town of Sakrand, Sindh. These rules hold for every AI tool. How the setup works: [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).

## Read first

1. `docs/DECISIONS.md`: binding. A later decision can replace an earlier one.
2. `docs/ARCHITECTURE.md` and `src/core/contracts.ts`: borders between modules.
3. `docs/EXTENDING.md`: file map and step-by-step recipes (mission, shop, vehicle, building, spoken line, song).
4. For models and drawing: `docs/ASSET_CONTRACT.md`, `docs/ASSET_PIPELINE.md`.

`archive/godot` is an abandoned version. Never use it as a source.

## Borders

- `src/core`, `src/engine`, `src/gameplay`, `src/world/cityData.ts` and `src/world/colliders.ts` never import Three.js and run in Node. Only the loop, input and settings files in `src/engine` may touch browser features, and settings must also work without them.
- Rendering, effects, sound and interface read the simulation and send `Intents`. They never change it.
- Balance numbers live in `src/data`; numbers per graphics level only in `src/data/quality.ts`.
- `public/assets`, `game/data/city.json` and the `.glb` files are generated. Change their source and rebuild.

## Code

- Strict types, no `any`, no swallowed errors, no stubs presented as finished.
- Files under 400 lines, functions under 50. No allocation in code that runs every frame.
- Look up library APIs in current documentation (Context7, `/mrdoob/three.js`) when unsure.

## Content

- Every text a player sees exists in English, Urdu and Sindhi, and is written for players: no codes or file names.
- Every spoken line needs a recording; a test names the missing ones.
- No gore. No guns in the story; only the separate battle mode has them (D58 to D60). No vehicles or police chases in shrine and mosque courtyards, no Quranic text as decoration.
- No assets from other games, copied map tiles, logos, phone numbers, or real people's faces or names. Every outside asset needs a licence that allows sharing and an entry in `CREDITS.md`.

## Checks

```bash
npm run typecheck
npx vitest run                                 # includes a bot that plays every mission
npm run build
node tests/perf/profile.mjs medium --phone     # after a drawing or model change; needs Chrome and a build
```

Report what was tested and what was not. Never claim a test on a real phone, or a judgement by ear, that did not happen.

## Safety

- Never commit keys, personal data or hosting details. Local configuration stays local.
- Do not commit, push or deploy unless the person asked for it. Merging into `main` publishes the game to all players ([docs/GITHUB.md](docs/GITHUB.md)).
- Record a new design decision as the next `D` number in `docs/DECISIONS.md`.
