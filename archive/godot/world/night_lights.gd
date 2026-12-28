class_name NightLights
extends Node3D
## A small pool of real lights that follows the nearest lamps after dark.

const POOL := [8, 16, 26]
const RANGE := 150.0

var focus := Vector3.ZERO
var _lamps: PackedVector3Array
var _grid: Dictionary = {}
var _lights: Array[OmniLight3D] = []
var _timer := 0.0


func setup(lamps: PackedVector3Array) -> void:
	_lamps = lamps
	for i in lamps.size():
		var c := CityIndex.cell_of(lamps[i].x, lamps[i].z)
		if not _grid.has(c):
			_grid[c] = PackedInt32Array()
		var list: PackedInt32Array = _grid[c]
		list.append(i)
		_grid[c] = list
	for i in POOL[2]:
		var l := OmniLight3D.new()
		l.omni_range = 17.0
		l.omni_attenuation = 1.3
		l.light_color = Color(1.0, 0.80, 0.52)
		l.light_energy = 0.0
		l.light_volumetric_fog_energy = 0.6
		l.shadow_enabled = false
		l.visible = false
		add_child(l)
		_lights.append(l)


func _process(delta: float) -> void:
	_timer -= delta
	if _timer > 0.0:
		return
	_timer = 0.4
	var on := WorldClock.is_night() and not WorldClock.is_outage()
	var chosen: Array = _nearest(POOL[clampi(int(Settings.get_value(&"quality")), 0, 2)]) if on else []
	for i in _lights.size():
		_lights[i].visible = i < chosen.size()
		if i < chosen.size():
			_lights[i].global_position = _lamps[chosen[i]]
			_lights[i].light_energy = 3.4


func _nearest(count: int) -> Array:
	var found: Array = []
	var c := CityIndex.cell_of(focus.x, focus.z)
	for x in range(-1, 2):
		for z in range(-1, 2):
			for i: int in _grid.get(c + Vector2i(x, z), PackedInt32Array()):
				if _lamps[i].distance_to(focus) < RANGE:
					found.append(i)
	found.sort_custom(func(a: int, b: int) -> bool: return _lamps[a].distance_squared_to(focus) < _lamps[b].distance_squared_to(focus))
	return found.slice(0, count)
