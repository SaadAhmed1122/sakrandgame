# Skill and agent matrix

> This is the record of the first build. The setup to use today: [AI_WORKFLOW.md](AI_WORKFLOW.md).

> The first plan below was written for a Godot desktop game. The project then moved to the browser (DECISIONS D12 to D17). What actually ran is in the log here.

## Execution log (browser version)

| Wave | Agent | Skills | Files | Result |
|---|---|---|---|---|
| 0-1 | Orchestrator | Invoked: superpowers:dispatching-parallel-agents, ecc:contract-first, claude-in-chrome | docs, `src/core` | Plan, contracts, web pivot |
| 1-4 | Orchestrator | None further | `src/world`, `src/render`, `src/game.ts`, `scripts`, `game/data` | City compiler, renderer, integration |
| 2 | B engine | Assigned: ecc:coding-standards, ecc:typescript-patterns. Use not reported | `src/engine` | 186 tests at hand-over |
| 2 | D UI, effects, audio | Assigned: impeccable, ecc:accessibility, ecc:make-interfaces-feel-better. Reported using impeccable | `src/ui`, `src/fx`, `src/audio` | Screens, HUD, touch, sound |
| 2 | F1, F2 buildings | Use not reported | `scripts/blender/buildings`, `scripts/blender/landmarks` | 12 shop and 10 house types, 22 landmarks |
| 2 | G1 vehicles | Use not reported | `scripts/blender/vehicles` | 9 vehicles and a trolley |
| 2 | G2 characters, props, plants | Use not reported | `scripts/blender/characters`, `scripts/blender/props` | 13 characters, 28 props, 9 plants |
| 3 | C gameplay | Assigned: ecc:coding-standards, ecc:typescript-patterns. Use not reported | `src/gameplay`, `src/data` | 25 missions, 11 jobs |
| 5 | Orchestrator, in place of a separate QA agent | None | `tests/e2e` | Lifecycle, touch and mission tests in Chrome |

## First plan (Godot, superseded)

Inventory taken 28 Dec 2026. The environment lists several hundred skills. Only skills that change the quality of a Godot + Blender game are routed; the rest are listed by group with the reason they stay idle.

## Routed skills

| Sub-agent | Role | Skills | Deliverable |
|---|---|---|---|
| Orchestrator | Integration, world compiler, streaming | superpowers:using-superpowers, superpowers:dispatching-parallel-agents, ecc:contract-first, superpowers:systematic-debugging, superpowers:verification-before-completion | `scripts/data`, `game/world`, main scene, builds |
| A Architect | System design | engineering:system-design, ecc:architecture-decision-records, ecc:contract-first | GDD, ARCHITECTURE, ADRs, `game/core` |
| B Engine | Loop, input, vehicles physics, save, road graph | ecc:coding-standards, ecc:error-handling, agent-skills:performance-optimization | `game/engine` |
| C Gameplay | Player, traffic, NPCs, police, missions, economy | ecc:coding-standards, agent-skills:incremental-implementation | `game/gameplay`, `game/data` missions |
| D UI/FX/Audio | HUD, menus, map, phone, FX, sound | impeccable:impeccable, ecc:accessibility, ecc:make-interfaces-feel-better | `game/ui`, `game/fx`, `game/audio` |
| E QA | Tests, lifecycle audit | engineering:testing-strategy, superpowers:verification-before-completion | `tests` |
| F Blender city | Buildings and landmarks | ecc:python-patterns | `scripts/blender/buildings*`, `landmarks*` |
| G Blender movers | Vehicles, characters, props | ecc:python-patterns, ecc:blender-motion-state-inspection | `scripts/blender/vehicles*`, `characters*`, `props*` |

## Tools
Blender 5.1.2, Godot 4.8, headless Chrome (sign atlas), ffmpeg (capture), Context7 (Godot and Blender documentation).

## Not applicable
| Group | Reason |
|---|---|
| Cloudflare, Workers, Sandbox, Turnstile | No server; the finished game is published by `.github/workflows/publish.yml` |
| Web and mobile framework skills (React, Vue, Next, Flutter, Swift, Kotlin, Django, Laravel, Spring, ...) | No such code in the project |
| Firecrawl, sn-search, SEO, ASO, marketing, pricing | No web research, storefront or campaign work |
| Figma, Canva, slides, documents, spreadsheets | UI is built directly in Godot |
| Finance, brokerage, healthcare, network, legal, logistics | Unrelated domain |
| ecc:typescript-patterns, ecc:vite-patterns | The TypeScript layout was superseded, see DECISIONS D1 |
