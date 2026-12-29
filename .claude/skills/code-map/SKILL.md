---
name: code-map
description: "Use when looking for where something is implemented in Sakrand City, how modules connect, or what a change would affect, before reading many source files."
---

# Code map

A graph of `src`, made with graphify. It saves reading the same files again and again. It is a local file and not in git.

```bash
uv tool run --from graphifyy==0.5.6 python scripts/tools/code_map.py     # build, or rebuild after code changes
graphify query "how does the police find the player"
graphify explain "Simulation"
graphify path "MissionManager" "Hud"
```

1. If `graphify-out/graph.json` is missing or older than the code, build it. No AI model or key is needed.
2. Ask the graph, then open only the lines it points to.
3. Source files win over the graph when they disagree.

`graphify` missing: `uv tool install graphifyy==0.5.6`. Without `uv`, use the file map in `docs/EXTENDING.md` and search the text.
