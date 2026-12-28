# Common brief for code sub-agents
Project root P: the folder that holds `package.json`. The game is a web game (TypeScript, Three.js, Vite) for desktop browsers AND phones. Ignore the old Godot project in `game/` (only `game/data/city.json` and `game/assets/` are live; other agents are writing models there).
1. Read `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `src/core/contracts.ts`, `src/core/bus.ts` first. The contract is binding. If it is wrong or missing something, say so in your report; do not change it.
2. Edit only the files you own. Do not run git commands, do not change `package.json`, do not install packages (three, vite, vitest, typescript, playwright-core are installed; Chrome is at `/Applications/Google Chrome.app`).
3. Checks: `npx tsc --noEmit` (errors in other agents' unfinished files are not yours; yours must be zero) and `npx vitest run tests/<yours>`. Use your own port if you start a dev server, and stop only processes you started.
4. Look up Three.js or browser APIs in Context7 (`/mrdoob/three.js`) when unsure.
5. Strict types, no `any`, no silent failures, no TODO stubs presented as finished, no per-frame allocation in hot paths. Files under 400 lines, functions under 50.
6. Report honestly in under 40 lines: what works, how it was tested with numbers, what is unfinished.
7. Quality numbers go in `src/data/quality.ts`. After a drawing change run `tests/perf/profile.mjs` and keep to the budgets in `docs/ASSET_PIPELINE.md`.
