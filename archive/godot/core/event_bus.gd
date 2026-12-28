extends Node
## Autoload "Events". The only channel from simulation to presentation, and
## (request_* signals) from presentation back to simulation.
## Payloads are ids, primitives or read-only snapshots, never live sim nodes.

# --- Lifecycle ---
signal state_changed(from: Contracts.State, to: Contracts.State)
signal world_reset ## Clear all runtime state: emitted on entering LOADING.
signal loading_progress(ratio: float, label_key: String)
signal world_ready
signal game_saved(slot: int)
signal game_loaded(slot: int)
signal save_failed(slot: int, reason: String)

# --- Player and vehicles ---
signal player_entered_vehicle(vehicle_id: StringName)
signal player_exited_vehicle
signal player_knocked_down
signal interact_prompt(text: String) ## Localised; empty hides the prompt.
signal vehicle_collision(position: Vector3, impulse: float, involves_player: bool)
signal vehicle_damaged(ratio: float) ## Player vehicle health, 0 to 1.
signal vehicle_disabled(position: Vector3)
signal vehicle_horn(position: Vector3, vehicle_id: StringName, on: bool)
signal wheel_dust(position: Vector3, strength: float)
signal footstep(position: Vector3, surface: StringName)
signal npc_hit(position: Vector3)

# --- Wanted ---
signal crime_committed(kind: StringName, position: Vector3)
signal wanted_changed(stars: int)
signal player_busted(fine: int)
signal bribe_offered(amount: int)

# --- Missions and activities ---
signal mission_available(mission_id: StringName)
signal mission_started(mission: MissionSnapshot)
signal mission_updated(mission: MissionSnapshot)
signal mission_completed(mission_id: StringName, reward: int)
signal mission_failed(mission_id: StringName, reason_key: String)
signal dialogue_line(speaker: String, text: String, seconds: float)
signal dialogue_finished
signal gps_route_changed(points: PackedVector3Array)
signal activity_started(activity_id: StringName)
signal activity_finished(activity_id: StringName, reward: int)
signal minigame_opened(kind: StringName, params: Dictionary)
signal collectible_found(kind: StringName, count: int, total: int)
signal achievement_unlocked(achievement_id: StringName)

# --- Economy ---
signal money_changed(balance: int, delta: int)
signal shop_opened(shop_id: StringName, items: Array)
signal property_bought(property_id: StringName)

# --- World ---
signal clock_minute(day: int, hour: int, minute: int)
signal weather_changed(weather: Contracts.Weather)
signal power_outage(active: bool)
signal district_entered(district_id: StringName, display_name: String)
signal photo_taken(place_id: StringName)
signal festival_fireworks(position: Vector3)
signal notify(text: String, kind: StringName) ## kind: info, good, bad, money

# --- Intents: UI to simulation ---
signal request_new_game(difficulty: Contracts.Difficulty)
signal request_continue(slot: int)
signal request_save(slot: int)
signal request_pause
signal request_resume
signal request_restart ## Restart from the last checkpoint or save.
signal request_quit_to_menu
signal request_start_mission(mission_id: StringName)
signal request_abort_mission
signal request_retry_mission
signal request_waypoint(position: Vector3)
signal request_clear_waypoint
signal request_purchase(shop_id: StringName, item_id: StringName)
signal request_pay_bribe(accept: bool)
signal request_minigame_result(success: bool, score: int)
signal request_advance_dialogue
signal request_shop_close
signal request_photo_mode(active: bool)
