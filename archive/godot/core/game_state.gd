extends Node
## Autoload "GameState". Owns the top-level state machine and the published
## snapshots. Simulation writes through publish_*; UI only reads.

var state: Contracts.State:
	get: return _state

var difficulty: Contracts.Difficulty:
	get: return _difficulty

var player: PlayerSnapshot:
	get: return _player

var vehicle: VehicleSnapshot:
	get: return _vehicle

## Null when no mission is active.
var mission: MissionSnapshot:
	get: return _mission

var money: int:
	get: return _money

var stars: int:
	get: return _stars

var _state := Contracts.State.BOOT
var _difficulty := Contracts.Difficulty.NORMAL
var _player := PlayerSnapshot.new()
var _vehicle := VehicleSnapshot.new()
var _mission: MissionSnapshot
var _money := 0
var _stars := 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Events.request_pause.connect(request_state.bind(Contracts.State.PAUSED))
	Events.request_resume.connect(request_state.bind(Contracts.State.PLAYING))
	Events.request_quit_to_menu.connect(request_state.bind(Contracts.State.MENU))


## Returns false and changes nothing when the transition is not allowed.
func request_state(to: Contracts.State) -> bool:
	if to == _state:
		return true
	if not can_enter(to):
		push_warning("Rejected state change %s -> %s" % [
			Contracts.state_name(_state), Contracts.state_name(to)])
		return false
	var from := _state
	_exit(from)
	_state = to
	_enter(to)
	Events.state_changed.emit(from, to)
	return true


func can_enter(to: Contracts.State) -> bool:
	return to in Contracts.TRANSITIONS[_state]


func is_playing() -> bool:
	return _state == Contracts.State.PLAYING


func publish_player(s: PlayerSnapshot) -> void:
	_player = s


func publish_vehicle(s: VehicleSnapshot) -> void:
	_vehicle = s


func publish_mission(s: MissionSnapshot) -> void:
	_mission = s


func publish_money(balance: int) -> void:
	_money = balance


func publish_stars(value: int) -> void:
	_stars = clampi(value, 0, 5)


func set_difficulty(value: Contracts.Difficulty) -> void:
	_difficulty = value


func _exit(from: Contracts.State) -> void:
	match from:
		Contracts.State.PAUSED, Contracts.State.GAME_OVER, Contracts.State.VICTORY:
			get_tree().paused = false


func _enter(to: Contracts.State) -> void:
	match to:
		Contracts.State.LOADING:
			_reset_snapshots()
			Events.world_reset.emit()
		Contracts.State.PAUSED, Contracts.State.GAME_OVER, Contracts.State.VICTORY:
			get_tree().paused = true


func _reset_snapshots() -> void:
	_player = PlayerSnapshot.new()
	_vehicle = VehicleSnapshot.new()
	_mission = null
	_money = 0
	_stars = 0
