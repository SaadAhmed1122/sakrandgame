# ADR 2: The city is data plus instanced kits
**Status:** accepted
**Context:** OSM gives about 140 km of residential streets but only 17 building footprints. One baked city model would be very large and slow to rebuild.
**Decision:** Blender produces reusable kits and hero landmarks. A deterministic script writes `city.json`; the game streams 256 m chunks as MultiMeshes.
**Consequences:** Small download, quick iteration, few draw calls. Buildings of one type share a mesh, so variety must come from tint, sign and variant.
**Rejected:** one baked `.glb` per district (memory, slow imports); fully runtime generation (no Blender sources).
