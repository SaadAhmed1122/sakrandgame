extends SceneTree
## Regenerates the [input] section of project.godot from
## Contracts.DEFAULT_BINDINGS:
##   godot --headless --path game --script res://core/build_input_map.gd


func _init() -> void:
	for action: StringName in Contracts.DEFAULT_BINDINGS:
		var events: Array[InputEvent] = []
		for spec: String in Contracts.DEFAULT_BINDINGS[action]:
			events.append(parse(spec))
		ProjectSettings.set_setting("input/" + action, {
			"deadzone": 0.2, "events": events})
	var err := ProjectSettings.save()
	print("input map saved: ", error_string(err))
	quit(0 if err == OK else 1)


static func parse(spec: String) -> InputEvent:
	var value := spec.substr(2)
	match spec[0]:
		"k":
			var key := InputEventKey.new()
			key.physical_keycode = OS.find_keycode_from_string(value)
			assert(key.physical_keycode != KEY_NONE, "Unknown key " + value)
			return key
		"m":
			var mouse := InputEventMouseButton.new()
			mouse.button_index = value.to_int() as MouseButton
			return mouse
		"j":
			var button := InputEventJoypadButton.new()
			button.button_index = value.to_int() as JoyButton
			return button
		"a":
			var axis := InputEventJoypadMotion.new()
			axis.axis = value.left(-1).to_int() as JoyAxis
			axis.axis_value = 1.0 if value.ends_with("+") else -1.0
			return axis
	push_error("Bad binding: " + spec)
	return null
