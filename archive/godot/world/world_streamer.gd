class_name WorldStreamer
extends Node3D
## Builds the static city around a focus point: detailed cells near, one box batch per cell far away.

const CELL := CityIndex.CELL
const BUILD_BUDGET_USEC := 3500
const RADII := [ # quality -> {detail, props, crops, trees} metres
	{"detail": 230.0, "props": 110.0, "crops": 60.0, "trees": 220.0},
	{"detail": 340.0, "props": 150.0, "crops": 80.0, "trees": 330.0},
	{"detail": 450.0, "props": 190.0, "crops": 105.0, "trees": 460.0},
]
const COLLISION_RADIUS := 1 # cells
const HIDDEN := Transform3D(Basis.from_scale(Vector3.ONE * 0.001), Vector3(0, -50, 0))

var _index := CityIndex.new()
var _kit := KitLibrary.new()
var _focus: Node3D
var _far: Dictionary = {} # cell -> MultiMeshInstance3D
var _wire_nodes: Dictionary = {}
var _layers: Dictionary = {"detail": {}, "props": {}, "trees": {}, "crops": {}} # layer -> cell -> Node3D
var _bodies: Dictionary = {} # cell -> RID
var _slab_nodes: Dictionary = {} # region -> MultiMeshInstance3D
var _queue: Array[Array] = [] # [distance, layer, cell]
var _last_cell := Vector2i(99999, 99999)
var _built := false
var _lights: NightLights


func _ready() -> void:
	Settings.changed.connect(_on_setting)


func _exit_tree() -> void:
	for cell: Vector2i in _bodies:
		PhysicsServer3D.free_rid(_bodies[cell])
	_bodies.clear()


func set_focus(node: Node3D) -> void:
	_focus = node


func is_ready_at(p: Vector3) -> bool:
	var c := CityIndex.cell_of(p.x, p.z)
	return _built and _bodies.has(c) and (not _index.near.has(c) or _layers.detail.has(c))


## Build everything needed around p. Emits loading_progress and world_ready.
func prime(p: Vector3) -> void:
	if not _built:
		await _load_assets()
	_refresh(p)
	var total := maxi(1, _queue.size())
	while not _queue.is_empty():
		_work(24000)
		Events.loading_progress.emit(0.6 + 0.4 * (1.0 - float(_queue.size()) / total), "loading_streets")
		await get_tree().process_frame
	Events.loading_progress.emit(1.0, "loading_done")
	Events.world_ready.emit()


func _load_assets() -> void:
	Events.loading_progress.emit(0.02, "loading_map")
	await get_tree().process_frame
	var task := WorkerThreadPool.add_task(_index.build.bind(CityData.data()))
	await _wait_for(task)
	Events.loading_progress.emit(0.2, "loading_models")
	var paths := Array(KitLibrary.paths())
	paths.append(Contracts.MODEL_DIR + "world_ground.glb")
	for l in _index.landmarks:
		var path: String = Contracts.MODEL_DIR + l.asset + ".glb"
		if not path in paths:
			paths.append(path)
	for i in paths.size():
		if ResourceLoader.exists(paths[i]):
			ResourceLoader.load_threaded_request(paths[i])
	for i in paths.size():
		while ResourceLoader.exists(paths[i]) and ResourceLoader.load_threaded_get_status(paths[i]) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			await get_tree().process_frame
		Events.loading_progress.emit(0.2 + 0.3 * i / paths.size(), "loading_models")
	_kit.load_all()
	add_child(GroundBuilder.build())
	await get_tree().process_frame
	_add_landmarks()
	_add_far_layers()
	_lights = NightLights.new()
	_lights.setup(_index.lamps)
	add_child(_lights)
	_built = true


func _wait_for(task: int) -> void:
	while not WorkerThreadPool.is_task_completed(task):
		await get_tree().process_frame
	WorkerThreadPool.wait_for_task_completion(task)


func _process(_delta: float) -> void:
	if not _built or _focus == null or not is_instance_valid(_focus):
		return
	var p := _focus.global_position
	var cell := CityIndex.cell_of(p.x, p.z)
	if cell != _last_cell:
		_refresh(p)
	_lights.focus = p
	if not _queue.is_empty():
		_work(BUILD_BUDGET_USEC)


func _on_setting(key: StringName, _value: Variant) -> void:
	if key == &"quality":
		_last_cell = Vector2i(99999, 99999)


func _refresh(p: Vector3) -> void:
	var here := CityIndex.cell_of(p.x, p.z)
	_last_cell = here
	_queue.clear()
	var radii: Dictionary = RADII[clampi(int(Settings.get_value(&"quality")), 0, 2)]
	for x in range(-COLLISION_RADIUS, COLLISION_RADIUS + 1):
		for z in range(-COLLISION_RADIUS, COLLISION_RADIUS + 1):
			_ensure_body(here + Vector2i(x, z))
	for cell: Vector2i in _bodies.keys():
		if maxi(absi(cell.x - here.x), absi(cell.y - here.y)) > COLLISION_RADIUS + 1:
			PhysicsServer3D.free_rid(_bodies[cell])
			_bodies.erase(cell)
	_plan("detail", _index.near, here, radii.detail)
	_plan("props", _index.props, here, radii.props)
	_plan("trees", _index.trees, here, radii.trees)
	_plan("crops", _index.crops, here, radii.crops)
	_queue.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])


func _plan(layer: String, source: Dictionary, here: Vector2i, radius: float) -> void:
	var loaded: Dictionary = _layers[layer]
	var r := ceili(radius / CELL)
	for x in range(-r, r + 1):
		for z in range(-r, r + 1):
			var d := Vector2(x, z).length()
			var cell := here + Vector2i(x, z)
			if d * CELL <= radius + CELL * 0.5 and source.has(cell) and not loaded.has(cell):
				_queue.append([d, layer, cell])
	for cell: Vector2i in loaded.keys():
		if Vector2(cell - here).length() * CELL > radius + CELL * 1.6:
			_unload(layer, cell)


func _work(budget_usec: int) -> void:
	var start := Time.get_ticks_usec()
	while not _queue.is_empty() and Time.get_ticks_usec() - start < budget_usec:
		var job: Array = _queue.pop_front()
		if (_layers[job[1]] as Dictionary).has(job[2]):
			continue
		match job[1]:
			"detail":
				_build_layer("detail", _index.near[job[2]], job[2], 0.0, true)
				if _far.has(job[2]):
					_far[job[2]].visible = false
			"props":
				_build_layer("props", _index.props[job[2]], job[2], 210.0, true)
			"trees":
				_build_layer("trees", _index.trees[job[2]], job[2], 0.0, true)
			"crops":
				_build_crops(job[2])


func _unload(layer: String, cell: Vector2i) -> void:
	var loaded: Dictionary = _layers[layer]
	(loaded[cell] as Node3D).queue_free()
	loaded.erase(cell)
	if layer == "detail" and _far.has(cell):
		_far[cell].visible = true
	elif layer == "crops":
		_show_slabs(cell, true)


func _build_layer(layer: String, by_asset: Dictionary, cell: Vector2i, visible_to: float, shadows: bool) -> void:
	var holder := Node3D.new()
	for asset: String in by_asset:
		var mesh: Mesh = _kit.meshes.get(asset)
		if mesh == null:
			continue
		var mmi := _multimesh(mesh, by_asset[asset])
		mmi.visibility_range_end = visible_to
		mmi.visibility_range_end_margin = 12.0 if visible_to > 0.0 else 0.0
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(mmi)
	add_child(holder)
	_layers[layer][cell] = holder


static func _multimesh(mesh: Mesh, buffer: PackedFloat32Array) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_custom_data = true
	mm.mesh = mesh
	mm.instance_count = buffer.size() / CityIndex.STRIDE
	mm.buffer = buffer
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	return mmi


# --- far layers ---------------------------------------------------------------

func _add_far_layers() -> void:
	var box := BoxMesh.new()
	box.size = Vector3.ONE
	var unit := _offset_box(box, "far_box")
	for cell: Vector2i in _index.boxes:
		var mmi := _multimesh(unit, _index.boxes[cell])
		mmi.visibility_range_end = 2600.0
		add_child(mmi)
		_far[cell] = mmi
	var slab := _offset_box(box, "crop_slab")
	for region: Vector2i in _index.slabs:
		var mmi := _multimesh(slab, _index.slabs[region])
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mmi)
		_slab_nodes[region] = mmi
	var wire_material := ShaderMaterial.new()
	wire_material.shader = load("res://world/shaders/wire.gdshader")
	for cell: Vector2i in _index.wires:
		_wire_nodes[cell] = _wire_mesh(_index.wires[cell], wire_material)
		add_child(_wire_nodes[cell])


## Unit box with x centred, y from 0 to 1 and the front face at z = 0.
func _offset_box(box: BoxMesh, shader: String) -> ArrayMesh:
	var arrays := box.get_mesh_arrays()
	var v: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	for i in v.size():
		v[i] += Vector3(0, 0.5, -0.5)
	arrays[Mesh.ARRAY_VERTEX] = v
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var m := ShaderMaterial.new()
	m.shader = load("res://world/shaders/%s.gdshader" % shader)
	if shader == "crop_slab":
		m.set_shader_parameter("macro_tex", MaterialLibrary.macro_texture())
	mesh.surface_set_material(0, m)
	return mesh


func _wire_mesh(points: PackedVector3Array, material: Material) -> MeshInstance3D:
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = points
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_LINES, arrays)
	mesh.surface_set_material(0, material)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = 300.0
	return mi


# --- crops ----------------------------------------------------------------------

func _build_crops(cell: Vector2i) -> void:
	var holder := Node3D.new()
	var buffers := {}
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(cell)
	for tile: Dictionary in _index.crops[cell]:
		_scatter(tile, buffers, rng)
	for asset: String in buffers:
		if not _kit.meshes.has(asset):
			continue
		var mmi := _multimesh(_kit.meshes[asset], buffers[asset])
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if asset.begins_with("TREE_") else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(mmi)
	add_child(holder)
	_layers.crops[cell] = holder
	_show_slabs(cell, false)


func _scatter(tile: Dictionary, buffers: Dictionary, rng: RandomNumberGenerator) -> void:
	var spec: Array = {"sugarcane": ["CROP_Sugarcane", 1.9], "cotton": ["CROP_Cotton", 1.9], "wheat": ["CROP_Wheat", 1.85],
		"banana": ["TREE_Banana", 3.2], "forest": ["TREE_Acacia", 9.0]}.get(tile.crop, ["CROP_Wheat", 2.0])
	var asset: String = spec[0]
	var step: float = spec[1]
	var rect: Rect2 = tile.rect
	if not buffers.has(asset):
		buffers[asset] = PackedFloat32Array()
	var buf: PackedFloat32Array = buffers[asset]
	var z := rect.position.y + step * 0.5
	while z < rect.end.y:
		var x := rect.position.x + step * 0.5
		while x < rect.end.x:
			var jitter := step * 0.12 if step < 5.0 else step * 0.4
			var p := Vector3(x + rng.randf_range(-jitter, jitter), 0, z + rng.randf_range(-jitter, jitter))
			var s := rng.randf_range(0.86, 1.14)
			var b := Basis(Vector3.UP, rng.randi_range(0, 3) * PI * 0.5 + rng.randf_range(-0.12, 0.12)).scaled(Vector3(s, s, s))
			buf.append_array(CityIndex.row_of(Transform3D(b, p), Color(rng.randi_range(0, 63), 0, 0, 0)))
			x += step
		z += step
	buffers[asset] = buf


func _show_slabs(cell: Vector2i, on: bool) -> void:
	for tile: Dictionary in _index.crops[cell]:
		var mmi: MultiMeshInstance3D = _slab_nodes[tile.region]
		mmi.multimesh.set_instance_transform(tile.index, CityIndex.slab_transform(tile.rect, tile.height) if on else HIDDEN)


# --- landmarks and collision --------------------------------------------------------

func _add_landmarks() -> void:
	var serial := 0
	for l in _index.landmarks:
		var path: String = Contracts.MODEL_DIR + l.asset + ".glb"
		if not ResourceLoader.exists(path):
			push_error("WorldStreamer: missing landmark %s" % path)
			continue
		var node := (load(path) as PackedScene).instantiate() as Node3D
		node.position = l.position
		node.rotation.y = l.yaw
		MaterialLibrary.apply(node)
		_prepare_landmark(node, serial)
		add_child(node)
		serial += 1


func _prepare_landmark(node: Node3D, serial: int) -> void:
	for body: StaticBody3D in node.find_children("*", "StaticBody3D", true, false):
		body.collision_layer = Contracts.LAYER_NO_VEHICLE if String(body.name).contains("novehicle") else Contracts.LAYER_WORLD
		body.collision_mask = 0
	var i := 0
	for m: MeshInstance3D in node.find_children("*_Sign_*", "MeshInstance3D", true, false):
		m.set_instance_shader_parameter(&"cell_override", float(LandmarkSigns.cell_for(String(node.name), i, serial)))
		i += 1
	for e: Node3D in node.find_children("FX_Smoke*", "Node3D", true, false):
		e.add_to_group(&"smoke_emitter")
	for e: Node3D in node.find_children("FX_Light*", "Node3D", true, false):
		_index.lamps.append(node.transform * KitLibrary._relative(e, node).origin)


func _ensure_body(cell: Vector2i) -> void:
	if _bodies.has(cell):
		return
	var body := PhysicsServer3D.body_create()
	PhysicsServer3D.body_set_mode(body, PhysicsServer3D.BODY_MODE_STATIC)
	PhysicsServer3D.body_set_space(body, get_world_3d().space)
	PhysicsServer3D.body_set_collision_layer(body, Contracts.LAYER_WORLD)
	PhysicsServer3D.body_set_collision_mask(body, 0)
	for source: Dictionary in [_index.near, _index.props, _index.trees]:
		if source.has(cell):
			_add_shapes(body, source[cell])
	_bodies[cell] = body


func _add_shapes(body: RID, by_asset: Dictionary) -> void:
	for asset: String in by_asset:
		var list: Array = _kit.shapes.get(asset, [])
		if list.is_empty():
			continue
		var b: PackedFloat32Array = by_asset[asset]
		for i in range(0, b.size(), CityIndex.STRIDE):
			var t := Transform3D(Vector3(b[i], b[i + 4], b[i + 8]), Vector3(b[i + 1], b[i + 5], b[i + 9]), Vector3(b[i + 2], b[i + 6], b[i + 10]), Vector3(b[i + 3], b[i + 7], b[i + 11]))
			for s: Array in list:
				PhysicsServer3D.body_add_shape(body, (s[0] as Shape3D).get_rid(), t * (s[1] as Transform3D))
