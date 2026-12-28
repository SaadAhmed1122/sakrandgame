class_name KitLibrary
extends RefCounted
## Loads kit .glb files and exposes, per asset id, one mesh and its collision shapes.

const KITS: Array[String] = ["kit_shops", "kit_houses", "kit_props", "kit_flora"]

var meshes: Dictionary = {} # id -> Mesh (transform already baked)
var shapes: Dictionary = {} # id -> Array of [Shape3D, Transform3D]


static func paths() -> PackedStringArray:
	var out := PackedStringArray()
	for k in KITS:
		out.append(Contracts.MODEL_DIR + k + ".glb")
	return out


func load_all() -> void:
	for path in paths():
		if not ResourceLoader.exists(path):
			push_error("KitLibrary: missing %s" % path)
			continue
		var root := (load(path) as PackedScene).instantiate()
		_scan(root)
		root.free()


func _scan(root: Node) -> void:
	for n: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		var id := String(n.name)
		if not (id.begins_with("BLDG_") or id.begins_with("PROP_") or id.begins_with("TREE_") or id.begins_with("CROP_") or id.begins_with("FLORA_")):
			continue
		if meshes.has(id):
			continue
		MaterialLibrary.apply_to_mesh(n.mesh)
		meshes[id] = n.mesh
	for body: StaticBody3D in root.find_children("*", "StaticBody3D", true, false):
		var id := _owner_id(String(body.name))
		if id.is_empty():
			push_warning("KitLibrary: collision '%s' has no matching asset" % body.name)
			continue
		if not shapes.has(id):
			shapes[id] = []
		for c in body.get_children():
			if c is CollisionShape3D and c.shape != null:
				(shapes[id] as Array).append([c.shape, _relative(c, root)])


func _owner_id(body_name: String) -> String:
	var best := ""
	for id: String in meshes:
		if body_name.begins_with(id) and id.length() > best.length():
			best = id
	return best


## Transform of node relative to the kit root; assets sit at the origin, so this is asset space.
static func _relative(node: Node3D, root: Node) -> Transform3D:
	var t := Transform3D.IDENTITY
	var n: Node = node
	while n != null and n != root:
		if n is Node3D:
			t = (n as Node3D).transform * t
		n = n.get_parent()
	return t
