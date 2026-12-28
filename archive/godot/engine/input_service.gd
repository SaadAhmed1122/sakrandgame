extends Node
## Autoload "InputService". Device-neutral input for gameplay: movement, look,
## driving axes, key hints and rebinding.

signal device_changed(is_gamepad: bool)
signal bindings_changed

const BINDINGS_PATH := "user://bindings.cfg"
const SECTION := "bindings"
const DEADZONE := 0.2
const ALL_DEVICES := -1
const MOUSE_RADIANS_PER_PIXEL := 0.0022
const STICK_RADIANS_PER_SECOND := 2.8
## Look input that nobody reads for this many frames is dropped, so a camera
## that wakes up later does not jump.
const STALE_LOOK_FRAMES := 10

## Actions of the two exclusive contexts. Everything else is shared by both.
const FOOT_ACTIONS: Array[StringName] = [
	Contracts.ACT_FORWARD, Contracts.ACT_BACK, Contracts.ACT_SPRINT,
	Contracts.ACT_WALK, Contracts.ACT_JUMP, Contracts.ACT_CROUCH,
]
const DRIVE_ACTIONS: Array[StringName] = [
	Contracts.ACT_THROTTLE, Contracts.ACT_BRAKE, Contracts.ACT_HANDBRAKE,
	Contracts.ACT_HORN, Contracts.ACT_LIGHTS, Contracts.ACT_RADIO,
]
const PAD_BUTTONS := {
	0: "A", 1: "B", 2: "X", 3: "Y", 4: "Back", 5: "Guide", 6: "Start",
	7: "L3", 8: "R3", 9: "LB", 10: "RB", 11: "D-Pad Up", 12: "D-Pad Down",
	13: "D-Pad Left", 14: "D-Pad Right",
}
const PAD_AXES := {
	"0-": "LS Left", "0+": "LS Right", "1-": "LS Up", "1+": "LS Down",
	"2-": "RS Left", "2+": "RS Right", "3-": "RS Up", "3+": "RS Down",
	"4+": "LT", "5+": "RT",
}

var _enabled := true
var _gamepad := false
var _look := Vector2.ZERO
var _look_read_frame := 0
var _enabled_process_frame := -1
var _enabled_physics_frame := -1


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	process_priority = -100
	_load_bindings()


func _input(event: InputEvent) -> void:
	_track_device(event)
	if _enabled and event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		_add_look(Vector2(motion.screen_relative.x, -motion.screen_relative.y)
			* MOUSE_RADIANS_PER_PIXEL)


func _process(delta: float) -> void:
	if not _enabled:
		return
	if Engine.get_process_frames() - _look_read_frame > STALE_LOOK_FRAMES:
		_look = Vector2.ZERO
	var stick := Input.get_vector(Contracts.ACT_LOOK_LEFT, Contracts.ACT_LOOK_RIGHT,
		Contracts.ACT_LOOK_DOWN, Contracts.ACT_LOOK_UP, DEADZONE)
	if stick != Vector2.ZERO:
		# Squared response: fine aim near the centre, full speed at the rim.
		_add_look(stick * stick.length() * STICK_RADIANS_PER_SECOND * delta)


## x is right, y is forward. Length is at most 1.
func move_vector() -> Vector2:
	if not _enabled:
		return Vector2.ZERO
	return Input.get_vector(Contracts.ACT_LEFT, Contracts.ACT_RIGHT,
		Contracts.ACT_BACK, Contracts.ACT_FORWARD, DEADZONE)


## Radians since the last read: x positive looks right, y positive looks up.
## Reading consumes the value, so call it from one place.
func look_delta() -> Vector2:
	var result := _look
	_look = Vector2.ZERO
	_look_read_frame = Engine.get_process_frames()
	return result


func drive(axis: Contracts.DriveInput) -> float:
	if not _enabled:
		return 0.0
	match axis:
		Contracts.DriveInput.THROTTLE:
			return Input.get_action_strength(Contracts.ACT_THROTTLE)
		Contracts.DriveInput.BRAKE:
			return Input.get_action_strength(Contracts.ACT_BRAKE)
		Contracts.DriveInput.STEER:
			return Input.get_axis(Contracts.ACT_LEFT, Contracts.ACT_RIGHT)
		Contracts.DriveInput.HANDBRAKE:
			return Input.get_action_strength(Contracts.ACT_HANDBRAKE)
	return 0.0


func pressed(action: StringName) -> bool:
	return _enabled and _known(action) and Input.is_action_pressed(action)


func just_pressed(action: StringName) -> bool:
	# The key press that closed a menu must not also trigger gameplay.
	if not _enabled or _just_enabled():
		return false
	return _known(action) and Input.is_action_just_pressed(action)


func set_enabled(on: bool) -> void:
	if on and not _enabled:
		_enabled_process_frame = Engine.get_process_frames()
		_enabled_physics_frame = Engine.get_physics_frames()
	_enabled = on
	_look = Vector2.ZERO


func is_enabled() -> bool:
	return _enabled


func is_gamepad() -> bool:
	return _gamepad


## Label of the first binding for the last used device, for example "E" or "X".
func hint(action: StringName) -> String:
	if not _known(action):
		return ""
	var fallback := ""
	for event in InputMap.action_get_events(action):
		if _is_pad(event) == _gamepad:
			return _label(event)
		if fallback.is_empty():
			fallback = _label(event)
	return fallback


## Replaces the first binding of the same device class and persists it. Returns
## false when the event is unusable or already taken in the same context.
func rebind(action: StringName, event: InputEvent) -> bool:
	if not Contracts.DEFAULT_BINDINGS.has(action):
		push_error("InputService: unknown action '%s'" % action)
		return false
	var spec := _to_spec(event)
	if spec.is_empty() or _conflicts(action, spec):
		return false
	var specs := PackedStringArray()
	var replaced := false
	for old in InputMap.action_get_events(action):
		if not replaced and _is_pad(old) == _is_pad(event):
			specs.append(spec)
			replaced = true
		elif _to_spec(old) != spec:
			specs.append(_to_spec(old))
	if not replaced:
		specs.append(spec)
	_set_action(action, specs)
	_store_bindings()
	bindings_changed.emit()
	return true


func reset_bindings() -> void:
	for action: StringName in Contracts.DEFAULT_BINDINGS:
		_set_action(action, PackedStringArray(Contracts.DEFAULT_BINDINGS[action]))
	_store_bindings()
	bindings_changed.emit()


func _add_look(amount: Vector2) -> void:
	var scaled: Vector2 = amount * float(Settings.get_value(&"mouse_sens"))
	if Settings.get_value(&"invert_y"):
		scaled.y = -scaled.y
	_look += scaled


func _just_enabled() -> bool:
	if Engine.is_in_physics_frame():
		return Engine.get_physics_frames() == _enabled_physics_frame
	return Engine.get_process_frames() == _enabled_process_frame


func _known(action: StringName) -> bool:
	if InputMap.has_action(action):
		return true
	push_error("InputService: unknown action '%s'" % action)
	return false


func _track_device(event: InputEvent) -> void:
	var pad := _gamepad
	if event is InputEventJoypadButton:
		pad = true
	elif event is InputEventJoypadMotion:
		# Stick drift must not steal the hints from a keyboard player.
		if absf((event as InputEventJoypadMotion).axis_value) > 0.5:
			pad = true
	elif event is InputEventKey or event is InputEventMouseButton:
		pad = false
	if pad != _gamepad:
		_gamepad = pad
		device_changed.emit(pad)


func _is_pad(event: InputEvent) -> bool:
	return event is InputEventJoypadButton or event is InputEventJoypadMotion


func _conflicts(action: StringName, spec: String) -> bool:
	for other: StringName in Contracts.DEFAULT_BINDINGS:
		if other == action or not _share_context(action, other):
			continue
		for event in InputMap.action_get_events(other):
			if _to_spec(event) == spec:
				push_warning("InputService: %s is already used by '%s'" % [spec, other])
				return true
	return false


func _share_context(a: StringName, b: StringName) -> bool:
	return not ((a in FOOT_ACTIONS and b in DRIVE_ACTIONS)
		or (a in DRIVE_ACTIONS and b in FOOT_ACTIONS))


func _set_action(action: StringName, specs: PackedStringArray) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, DEADZONE)
	InputMap.action_erase_events(action)
	for spec in specs:
		var event := _from_spec(spec)
		if event != null:
			InputMap.action_add_event(action, event)


## Same notation as Contracts.DEFAULT_BINDINGS. "" when the event is unusable.
func _to_spec(event: InputEvent) -> String:
	if event is InputEventKey:
		var key := event as InputEventKey
		var code := key.physical_keycode if key.physical_keycode != KEY_NONE else key.keycode
		return "" if code == KEY_NONE else "k:" + OS.get_keycode_string(code)
	if event is InputEventMouseButton:
		return "m:%d" % (event as InputEventMouseButton).button_index
	if event is InputEventJoypadButton:
		return "j:%d" % (event as InputEventJoypadButton).button_index
	if event is InputEventJoypadMotion:
		var motion := event as InputEventJoypadMotion
		if absf(motion.axis_value) < 0.5:
			return ""
		return "a:%d%s" % [motion.axis, "+" if motion.axis_value > 0.0 else "-"]
	return ""


func _from_spec(spec: String) -> InputEvent:
	var value := spec.substr(2)
	var event: InputEvent = null
	match spec.left(2):
		"k:":
			var code := OS.find_keycode_from_string(value)
			if code != KEY_NONE:
				event = InputEventKey.new()
				event.physical_keycode = code
		"m:":
			event = InputEventMouseButton.new()
			event.button_index = value.to_int() as MouseButton
		"j:":
			event = InputEventJoypadButton.new()
			event.button_index = value.to_int() as JoyButton
		"a:":
			event = InputEventJoypadMotion.new()
			event.axis = value.left(-1).to_int() as JoyAxis
			event.axis_value = 1.0 if value.ends_with("+") else -1.0
	if event == null:
		push_error("InputService: bad binding '%s'" % spec)
		return null
	event.device = ALL_DEVICES
	return event


func _label(event: InputEvent) -> String:
	var spec := _to_spec(event)
	if spec.is_empty():
		return ""
	var value := spec.substr(2)
	match spec.left(2):
		"k:":
			return _key_label((event as InputEventKey).physical_keycode, value)
		"m:":
			return "Mouse " + value
		"j:":
			return PAD_BUTTONS.get(value.to_int(), "Button " + value)
		"a:":
			return PAD_AXES.get(value, "Axis " + value)
	return value


## Physical keys are shown as printed on the user's layout.
func _key_label(physical: Key, fallback: String) -> String:
	if DisplayServer.get_name() == "headless":
		return fallback
	var local := DisplayServer.keyboard_get_keycode_from_physical(physical)
	var text := OS.get_keycode_string(local)
	return fallback if text.is_empty() else text


func _load_bindings() -> void:
	if not FileAccess.file_exists(BINDINGS_PATH):
		return
	var file := ConfigFile.new()
	var err := file.load(BINDINGS_PATH)
	if err != OK:
		push_warning("InputService: %s is unreadable (%s); using defaults" % [
			BINDINGS_PATH, error_string(err)])
		return
	for action: StringName in Contracts.DEFAULT_BINDINGS:
		var specs: Variant = file.get_value(SECTION, action, null)
		if specs is PackedStringArray and not specs.is_empty():
			_set_action(action, specs)


func _store_bindings() -> void:
	var file := ConfigFile.new()
	for action: StringName in Contracts.DEFAULT_BINDINGS:
		var specs := PackedStringArray()
		for event in InputMap.action_get_events(action):
			specs.append(_to_spec(event))
		file.set_value(SECTION, action, specs)
	var err := file.save(BINDINGS_PATH)
	if err != OK:
		push_error("InputService: cannot write %s (%s)" % [
			BINDINGS_PATH, error_string(err)])
