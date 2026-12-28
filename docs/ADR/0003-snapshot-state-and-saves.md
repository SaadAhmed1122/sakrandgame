# ADR 3: World rebuild on restart, provider-based saves
**Status:** accepted
**Context:** Open-world restarts often leak timers, listeners and entities.
**Decision:** `World` is freed and rebuilt on LOADING, and autoloads clear on `world_reset`. Saves are versioned JSON collected from registered providers and store progress, not scene state.
**Consequences:** Restart costs a short load. Traffic and pedestrians are not preserved across loads. New systems save by implementing two methods.
