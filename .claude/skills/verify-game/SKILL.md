---
name: verify-game
description: "Use before saying that a change to Sakrand City works, is finished or is ready to merge, and when choosing which tests to run."
---

# Verify the game

Always:

```bash
npm run typecheck
npx vitest run
npm run build
```

Then by what changed:

| Changed | Also run |
|---|---|
| Start, menus, saves, `src/game.ts` | `node tests/e2e/lifecycle.mjs` |
| Loading, `src/main.ts`, `src/front.ts`, packed files | `node tests/e2e/start.mjs`, `node tests/e2e/dist.mjs` |
| Drawing, models, textures | `node tests/perf/profile.mjs <low, medium or high> [--phone]`; budgets are in `docs/ASSET_PIPELINE.md` |
| Anything created or freed at run time | `node tests/e2e/leak.mjs`: numbers stay constant |
| Touch or layout | `node tests/e2e/touch.mjs` |
| Missions | `node tests/e2e/missions.mjs <first id> <how many> <speed>` |
| Street talk, voices | `node tests/e2e/gossip.mjs`, `node tests/e2e/sound.mjs` |
| Map, props, shops | `.venv/bin/python scripts/tools/check_lanes.py` |

- Browser tests need Google Chrome (`CHROME=/path/to/chrome` if it is elsewhere). Run `npm run build` first. Run performance tests one at a time.
- Look at a visible change in the browser. Tests do not see an ugly screen.
- Report commands and numbers. If a check failed or was skipped, say so. Phone figures come from an imitation on a computer, not from a phone.
