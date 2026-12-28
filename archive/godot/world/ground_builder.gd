class_name GroundBuilder
extends RefCounted
## Turns world_ground.glb into shaded ground plus collision: one flat slab and a mesh for ramps and canal banks.

const HALF := 7000.0


static func build() -> Node3D:
	var root := (load(Contracts.MODEL_DIR + "world_ground.glb") as PackedScene).instantiate() as Node3D
	var raised := PackedVector3Array()
	for m: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		var id := m.mesh.surface_get_material(0).resource_name
		m.set_surface_override_material(0, MaterialLibrary.ground() if id == "M_Dirt" else _material(id))
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if id in ["M_Concrete", "M_RoadAsphalt"] else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if id in ["M_Paint", "M_Pavement", "M_Rail", "M_Ballast"]:
			m.visibility_range_end = 900.0
		if id in ["M_Concrete", "M_RoadAsphalt", "M_RoadDirt"]:
			_collect_raised(m, raised)
	root.add_child(_body(raised))
	return root


static func _material(id: String) -> Material:
	return MaterialLibrary.named("M_Dirt" if id == "M_FieldSoil" and not ResourceLoader.exists(MaterialLibrary.T + "T_FieldSoil_albedo.png") else id)


static func _collect_raised(m: MeshInstance3D, out: PackedVector3Array) -> void:
	var faces := m.mesh.get_faces()
	for i in range(0, faces.size(), 3):
		if maxf(faces[i].y, maxf(faces[i + 1].y, faces[i + 2].y)) > 0.06:
			for k in 3:
				out.append(m.transform * faces[i + k])


static func _body(raised: PackedVector3Array) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.name = "GroundBody"
	body.collision_layer = Contracts.LAYER_WORLD
	body.collision_mask = 0
	var slab := BoxShape3D.new()
	slab.size = Vector3(HALF * 2.0, 20.0, HALF * 2.0)
	var cs := CollisionShape3D.new()
	cs.shape = slab
	cs.position.y = -10.0
	body.add_child(cs)
	if not raised.is_empty():
		var mesh := ConcavePolygonShape3D.new()
		mesh.backface_collision = true
		mesh.set_faces(raised)
		var c2 := CollisionShape3D.new()
		c2.shape = mesh
		body.add_child(c2)
	return body
