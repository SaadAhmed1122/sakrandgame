# ADR 1: Godot 4.8 with layered, event-driven modules
**Status:** accepted
**Context:** Several agents build in parallel. The game needs headless tests and Windows and Linux builds from macOS.
**Decision:** Godot 4.8 with typed GDScript. Simulation and presentation communicate only through `Events` and snapshots held by `GameState`.
**Consequences:** UI can be built and tested without gameplay. Each new cross-layer fact needs a signal or a snapshot field. GDScript is slower than C#, so agent counts are capped and scenery uses MultiMesh.
**Rejected:** Unity (installed, but licence activation and opaque scenes slow automation); direct node references (faster to write, but couples agents).
