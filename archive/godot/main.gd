extends Node
## Composition root. Owns the World subtree and handles new game, continue and restart.
## Scenery (WorldStreamer) holds no game state, so it survives restarts; everything else is rebuilt.

const START_PLACE := &"bus_stop"
const START_MINUTES := 16.0 * 60.0 + 20.0
const SCENES: Array[Array] = [
	["Player", "res://gameplay/player.tscn"],
	["CameraRig", "res://gameplay/camera_rig.tscn"],
	["TrafficManager", "res://gameplay/traffic_manager.gd"],
	["PedestrianManager", "res://gameplay/pedestrian_manager.gd"],
	["PoliceManager", "res://gameplay/police_manager.gd"],
	["ActivityManager", "res://gameplay/activity_manager.gd"],
]

var _streamer: WorldStreamer
var _busy := false

@onready var _world: Node3D = $World


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	RoadGraph.build(CityData.data())
	Events.state_changed.connect(_on_state_changed)
	Events.request_new_game.connect(_on_new_game)
	Events.request_continue.connect(_on_continue)
	Events.request_restart.connect(_on_restart)
	Events.power_outage.connect(func(on: bool) -> void: RenderingServer.global_shader_parameter_set(&"power_on", 0.0 if on else 1.0))
	await get_tree().process_frame
	GameState.request_state(Contracts.State.MENU)
	if DevCapture.wanted():
		add_child(DevCapture.new())


func _on_new_game(difficulty: Contracts.Difficulty) -> void:
	GameState.set_difficulty(difficulty)
	_start(-1)


func _on_continue(slot: int) -> void:
	_start(slot)


func _on_restart() -> void:
	_start(0 if SaveService.has_slot(0) else -1)


## slot < 0 starts fresh.
func _start(slot: int) -> void:
	if _busy or not GameState.request_state(Contracts.State.LOADING):
		return
	_busy = true
	_clear_actors()
	await get_tree().process_frame
	if _streamer == null:
		_streamer = WorldStreamer.new()
		_streamer.name = "WorldStreamer"
		_world.add_child(_streamer)
	var spawn := CityData.place_position(START_PLACE)
	await _streamer.prime(spawn)
	_build_actors()
	var player := _world.get_node("Player") as Player
	player.teleport(spawn + Vector3.UP * 0.3, CityData.place_yaw(START_PLACE))
	if slot < 0:
		WorldClock.set_time(START_MINUTES)
	elif not SaveService.load_slot(slot):
		Events.notify.emit("Save could not be loaded. Starting from the bus stop.", &"bad")
	if player.global_position.distance_to(spawn) > WorldStreamer.CELL * 0.5:
		await _streamer.prime(player.global_position)
	_streamer.set_focus(player)
	await get_tree().physics_frame
	_busy = false
	GameState.request_state(Contracts.State.PLAYING)


func _build_actors() -> void:
	for entry in SCENES:
		var res: Resource = load(entry[1])
		var node: Node = (res as PackedScene).instantiate() if res is PackedScene else (res as GDScript).new()
		node.name = entry[0]
		_world.add_child(node)


func _clear_actors() -> void:
	Pools.clear()
	for c in _world.get_children():
		if c != _streamer:
			_world.remove_child(c)
			c.queue_free()
	if _streamer != null:
		_streamer.set_focus(null)


func _on_state_changed(_from: Contracts.State, to: Contracts.State) -> void:
	match to:
		Contracts.State.MENU:
			_clear_actors()
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		Contracts.State.PLAYING:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		_:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_WINDOW_FOCUS_OUT and GameState.is_playing() and not DevCapture.wanted():
		GameState.request_state(Contracts.State.PAUSED)
