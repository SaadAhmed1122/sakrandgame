extends Node
## Autoload "Settings". Typed user preferences: validated, applied to the
## engine at once and stored in user://settings.cfg.

signal changed(key: StringName, value: Variant)

const PATH := "user://settings.cfg"
const SECTION := "settings"
const BUSES: Array[StringName] = [&"Master", &"Music", &"SFX", &"Ambient", &"Radio"]

const DEFAULTS := {
	&"language": "en",
	&"quality": 1,
	&"fullscreen": false,
	&"vsync": true,
	&"fov": 70.0,
	&"mouse_sens": 1.0,
	&"invert_y": false,
	&"shake": 1.0,
	&"vol_master": 0.9,
	&"vol_music": 0.7,
	&"vol_sfx": 0.9,
	&"vol_ambient": 0.8,
	&"vol_radio": 0.7,
	&"units": "metric",
	&"subtitles": true,
	&"text_scale": 1.0,
	&"difficulty": Contracts.Difficulty.NORMAL,
}
const RANGES := {
	&"quality": [0, 2],
	&"fov": [50.0, 100.0],
	&"mouse_sens": [0.1, 4.0],
	&"shake": [0.0, 1.0],
	&"vol_master": [0.0, 1.0],
	&"vol_music": [0.0, 1.0],
	&"vol_sfx": [0.0, 1.0],
	&"vol_ambient": [0.0, 1.0],
	&"vol_radio": [0.0, 1.0],
	&"text_scale": [0.8, 1.5],
	&"difficulty": [0, 2],
}
const CHOICES := {
	&"language": ["en", "ur", "sd"],
	&"units": ["metric", "imperial"],
}
const BUS_KEYS := {
	&"vol_master": &"Master",
	&"vol_music": &"Music",
	&"vol_sfx": &"SFX",
	&"vol_ambient": &"Ambient",
	&"vol_radio": &"Radio",
}
## Low, Medium, High. Sky, particle and streaming owners read "quality" too.
const QUALITY: Array[Dictionary] = [
	{"scale": 0.75, "msaa": Viewport.MSAA_DISABLED, "fxaa": true, "lod": 3.0,
		"sun_shadow": 2048, "lamp_shadow": 1024},
	{"scale": 1.0, "msaa": Viewport.MSAA_2X, "fxaa": false, "lod": 1.5,
		"sun_shadow": 4096, "lamp_shadow": 2048},
	{"scale": 1.0, "msaa": Viewport.MSAA_4X, "fxaa": false, "lod": 1.0,
		"sun_shadow": 8192, "lamp_shadow": 4096},
]

var _values: Dictionary = DEFAULTS.duplicate()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_ensure_buses()
	_load()
	for key: StringName in _values:
		_apply(key)


func get_value(key: StringName) -> Variant:
	if not _values.has(key):
		push_error("Settings: unknown key '%s'" % key)
		return null
	return _values[key]


## Validates, applies, emits changed() and persists. Out-of-range numbers are
## clamped; a value of the wrong type is refused with an error.
func set_value(key: StringName, value: Variant) -> void:
	if not DEFAULTS.has(key):
		push_error("Settings: unknown key '%s'" % key)
		return
	var clean: Variant = _sanitise(key, value)
	if clean == null:
		push_error("Settings: invalid value %s for '%s'" % [value, key])
		return
	if clean == _values[key]:
		return
	_values[key] = clean
	_apply(key)
	changed.emit(key, clean)
	_store()


func reset_defaults() -> void:
	for key: StringName in DEFAULTS:
		if _values[key] != DEFAULTS[key]:
			_values[key] = DEFAULTS[key]
			_apply(key)
			changed.emit(key, _values[key])
	_store()


## Returns null when the value cannot be used for this key.
func _sanitise(key: StringName, value: Variant) -> Variant:
	var clean: Variant = null
	match typeof(DEFAULTS[key]):
		TYPE_BOOL:
			if value is bool or value is int:
				clean = bool(value)
		TYPE_INT:
			if value is int or value is float:
				clean = roundi(value)
		TYPE_FLOAT:
			if (value is int or value is float) and is_finite(value):
				clean = float(value)
		TYPE_STRING:
			if value is String or value is StringName:
				clean = String(value)
	if clean == null:
		return null
	if RANGES.has(key):
		return clamp(clean, RANGES[key][0], RANGES[key][1])
	if CHOICES.has(key) and clean not in CHOICES[key]:
		return null
	return clean


func _apply(key: StringName) -> void:
	if BUS_KEYS.has(key):
		_apply_volume(BUS_KEYS[key], _values[key])
		return
	match key:
		&"quality":
			_apply_quality(QUALITY[_values[key]])
		&"fullscreen":
			_apply_window_mode(_values[key])
		&"vsync":
			if not _is_headless():
				DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED
					if _values[key] else DisplayServer.VSYNC_DISABLED)


func _apply_volume(bus: StringName, linear: float) -> void:
	var index := AudioServer.get_bus_index(bus)
	AudioServer.set_bus_mute(index, linear <= 0.001)
	AudioServer.set_bus_volume_db(index, linear_to_db(maxf(linear, 0.001)))


func _apply_quality(preset: Dictionary) -> void:
	var root := get_tree().root
	root.scaling_3d_scale = preset.scale
	root.msaa_3d = preset.msaa
	root.screen_space_aa = (Viewport.SCREEN_SPACE_AA_FXAA if preset.fxaa
		else Viewport.SCREEN_SPACE_AA_DISABLED)
	root.mesh_lod_threshold = preset.lod
	root.positional_shadow_atlas_size = preset.lamp_shadow
	RenderingServer.directional_shadow_atlas_set_size(preset.sun_shadow, true)


func _apply_window_mode(fullscreen: bool) -> void:
	if _is_headless():
		return
	var current := DisplayServer.window_get_mode()
	if fullscreen:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	elif current == DisplayServer.WINDOW_MODE_FULLSCREEN:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)


func _is_headless() -> bool:
	return DisplayServer.get_name() == "headless"


func _ensure_buses() -> void:
	for bus in BUSES:
		if AudioServer.get_bus_index(bus) == -1:
			AudioServer.add_bus()
			var index := AudioServer.bus_count - 1
			AudioServer.set_bus_name(index, bus)
			AudioServer.set_bus_send(index, &"Master")


func _load() -> void:
	if not FileAccess.file_exists(PATH):
		return
	var file := ConfigFile.new()
	var err := file.load(PATH)
	if err != OK:
		push_warning("Settings: %s is unreadable (%s); using defaults" % [
			PATH, error_string(err)])
		return
	for key: StringName in DEFAULTS:
		if not file.has_section_key(SECTION, key):
			continue
		var stored: Variant = file.get_value(SECTION, key)
		var clean: Variant = _sanitise(key, stored)
		if clean == null:
			push_warning("Settings: ignored stored value %s for '%s'" % [stored, key])
		else:
			_values[key] = clean


func _store() -> void:
	var file := ConfigFile.new()
	for key: StringName in _values:
		file.set_value(SECTION, key, _values[key])
	var err := file.save(PATH)
	if err != OK:
		push_error("Settings: cannot write %s (%s)" % [PATH, error_string(err)])
