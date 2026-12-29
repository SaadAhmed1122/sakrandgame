---
name: update-game
description: "Use when adding or changing a feature, mission, place, vehicle, model, screen or sound in Sakrand City, above all when the work touches more than one area of the code."
---

# Update the game

You are the lead. You keep the contract, give out the work, join the parts and check the result. This is the process that built the game.

## 1. Understand

- Read `docs/DECISIONS.md` and the matching recipe in `docs/EXTENDING.md`. Find code with the `code-map` skill.
- If something is unclear, choose the strongest default and record it as the next `D` number. Ask only when the answer would change what gets built and nothing in the project settles it.

## 2. Choose the size

- **One area:** do it yourself, or give it to the one agent that owns the area. Continue with step 5.
- **Several areas:** steps 3 to 6.

## 3. Contract first

Write new interfaces, events and state in `src/core/contracts.ts` before anyone builds on them. For a difficult design use `sakrand-architect`. Agents treat the contract as fixed.

## 4. Give out the work in waves

| Agent | Area |
|---|---|
| `sakrand-engine` | Loop, input, physics, collision, roads, saves |
| `sakrand-gameplay` | Missions, traffic, people, police, economy |
| `sakrand-ui` | Interface, effects, sound |
| `sakrand-buildings`, `sakrand-landmarks`, `sakrand-vehicles`, `sakrand-characters-props` | Blender models |
| `sakrand-qa` | Tests and audits |
| You | `src/core`, `src/world`, `src/render`, `src/game.ts`, `src/main.ts`, `src/data/quality.ts`, `scripts/data`, `scripts/voice`, `scripts/build_assets.mjs`, `public/assets`, `package.json`, `tests/world`, anything shared |

- **Two agents never edit the same file in the same wave.** Work that shares a file goes in different waves.
- Independent tasks run at the same time. Usual order: contract, then engine, interface and models, then gameplay, then joining, then checks.
- Every task says: goal, files owned, files to read, what others are doing meanwhile, budgets, and how to check. Agents run no git commands and install nothing.
- If an agent stops early, for example at a usage limit, continue the same agent. Its work is unchecked until you have read it.

## 5. Join

- Read what came back and run the checks yourself. A report is not proof.
- After model or texture changes: `node scripts/build_assets.mjs [--only=tex,geo,city]`. After map changes: `.venv/bin/python scripts/data/compile_city.py`, then `scripts/tools/check_lanes.py`, then the pack step.
- Look at the change in the running game (`npm run dev`), at desktop and phone size.

## 6. Check and hand over

- Use the `verify-game` skill, or `sakrand-qa` for a large change.
- Update the documents that the change made wrong, and `CREDITS.md` for outside assets.
- For work in waves, end with this table, then say what is unfinished or untested:

| Wave | Agent | Skills used | Files | Checked by | Status |
|---|---|---|---|---|---|
