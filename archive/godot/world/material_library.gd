class_name MaterialLibrary
extends RefCounted
## Swaps the named placeholder materials of imported models for shared game materials.
## Per-node looks use instance shader parameters: tint (paint, cloth), lamp (lights), cell_override (signs).

const S := "res://world/shaders/"
const T := "res://assets/textures/"

## name -> [texture set, uv scale, base colour, tint mode, roughness mult]
const SURFACES := {
	"M_Brick": ["Brick", 0.5, Color(1.02, 0.98, 0.94), 0, 1.0],
	"M_BrickOchre": ["BrickOchre", 0.5, Color.WHITE, 0, 1.0],
	"M_BrickRed": ["BrickRed", 0.5, Color.WHITE, 0, 1.0],
	"M_Plaster": ["Plaster", 0.5, Color(0.96, 0.92, 0.85), 3, 1.0],
	"M_PlasterWhite": ["Plaster", 0.5, Color(1.12, 1.12, 1.1), 0, 1.0],
	"M_PaintTint": ["Plaster", 0.5, Color(1.0, 1.0, 1.0), 2, 1.0],
	"M_Concrete": ["Concrete", 0.5, Color(0.95, 0.93, 0.9), 0, 1.0],
	"M_Roof": ["RoofDust", 0.5, Color.WHITE, 0, 1.0],
	"M_Marble": ["Marble", 0.5, Color(0.95, 0.95, 0.95), 0, 1.0],
	"M_Paving": ["BrickPaver", 0.5, Color.WHITE, 0, 1.0],
	"M_Asphalt": ["Asphalt", 0.5, Color.WHITE, 0, 1.0],
	"M_Dirt": ["Dirt", 0.4, Color.WHITE, 0, 1.0],
	"M_FieldSoil": ["FieldSoil", 0.35, Color.WHITE, 0, 1.0],
	"M_Grass": ["Dirt", 0.4, Color(0.42, 0.56, 0.24), 0, 1.0],
	"M_TileBlueWhite": ["TileBlueWhite", 0.9, Color.WHITE, 0, 1.0],
	"M_TileNavy": ["TileNavy", 0.9, Color.WHITE, 0, 1.0],
	"M_TileRed": ["TileRed", 0.9, Color.WHITE, 0, 1.0],
	"M_DomePattern": ["DomePattern", 0.5, Color.WHITE, 0, 1.0],
	"M_FloralPanel": ["FloralPanel", 0.5, Color.WHITE, 0, 1.0],
	"M_Shutter": ["Shutter", 0.5, Color(1.3, 1.3, 1.3), 1, 1.0],
	"M_Metal": ["Metal", 0.5, Color(1.1, 1.1, 1.1), 0, 1.1],
	"M_MetalRust": ["MetalRust", 0.5, Color.WHITE, 0, 1.0],
	"M_MetalCorrugated": ["Corrugated", 0.5, Color.WHITE, 0, 1.0],
	"M_Wood": ["Wood", 0.5, Color(1.1, 1.05, 1.0), 0, 1.0],
	"M_Bark": ["Wood", 0.6, Color(0.62, 0.58, 0.54), 0, 1.2],
	"M_Fabric": ["Fabric", 1.0, Color.WHITE, 0, 1.0],
	"M_Ballast": ["Dirt", 0.9, Color(0.55, 0.52, 0.5), 0, 1.0],
	"M_Rail": ["MetalRust", 0.5, Color(0.8, 0.7, 0.65), 0, 0.8],
	"M_Paint": ["Plaster", 0.5, Color(1.0, 0.97, 0.86), 0, 0.8],
}
## name -> [roughness, metallic, base, subsurface]
const PLAIN := {
	"M_Dark": [0.95, 0.0, Color(0.035, 0.03, 0.027), 0.0],
	"M_Rubber": [0.92, 0.0, Color.WHITE, 0.0],
	"M_Plastic": [0.45, 0.0, Color.WHITE, 0.0],
	"M_Lettering": [0.6, 0.0, Color.WHITE, 0.0],
	"M_Skin": [0.62, 0.0, Color.WHITE, 0.25],
	"M_Hair": [0.7, 0.0, Color.WHITE, 0.0],
	"M_ClothTrim": [0.95, 0.0, Color.WHITE, 0.0],
}
## name -> [glow, energy, follows grid, blink phase]
const LAMPS := {
	"M_Emissive": [Color(1.0, 0.88, 0.66), 3.2, 1.0, 0.0],
	"M_HeadLight": [Color(1.0, 0.95, 0.84), 7.0, 0.0, 0.0],
	"M_TailLight": [Color(1.0, 0.07, 0.03), 4.0, 0.0, 0.0],
	"M_BeaconRed": [Color(1.0, 0.04, 0.02), 9.0, 0.0, 0.01],
	"M_BeaconBlue": [Color(0.05, 0.22, 1.0), 9.0, 0.0, 0.5],
}

static var _cache: Dictionary = {}
static var _macro: Texture2D
static var _missing: Dictionary = {}


## Replace every known material below root. Meshes are shared resources, so overrides go on the instances.
static func apply(root: Node) -> void:
	for n in _mesh_nodes(root):
		var mesh := n.mesh
		if mesh == null:
			continue
		for i in mesh.get_surface_count():
			var m := resolve(mesh.surface_get_material(i))
			if m != null:
				n.set_surface_override_material(i, m)


## Replace materials inside the mesh itself (kit meshes used by MultiMesh).
static func apply_to_mesh(mesh: Mesh) -> void:
	for i in mesh.get_surface_count():
		var m := resolve(mesh.surface_get_material(i))
		if m != null:
			mesh.surface_set_material(i, m)


static func set_param(root: Node, param: StringName, value: Variant) -> void:
	for n in _mesh_nodes(root):
		n.set_instance_shader_parameter(param, value)


static func resolve(original: Material) -> Material:
	if original == null:
		return null
	return named(original.resource_name.get_slice(".", 0), original)


static func named(id: String, fallback: Material = null) -> Material:
	if _cache.has(id):
		return _cache[id]
	var m := _make(id, fallback)
	if m == null:
		if not _missing.has(id):
			_missing[id] = true
			push_warning("MaterialLibrary: no game material named '%s'" % id)
		return fallback
	m.resource_name = id
	_cache[id] = m
	return m


static func macro_texture() -> Texture2D:
	if _macro == null:
		var noise := FastNoiseLite.new()
		noise.seed = 1853
		noise.frequency = 0.012
		noise.fractal_octaves = 5
		var img := noise.get_seamless_image(512, 512)
		img.generate_mipmaps()
		_macro = ImageTexture.create_from_image(img)
	return _macro


static func _make(id: String, fallback: Material) -> Material:
	if SURFACES.has(id):
		return _surface(SURFACES[id], id)
	if PLAIN.has(id):
		var p: Array = PLAIN[id]
		return _shader("plain", {"rough": p[0], "metal": p[1], "base": p[2], "sss": p[3]})
	if LAMPS.has(id):
		var l: Array = LAMPS[id]
		return _shader("lamp", {"glow": l[0], "energy": l[1], "grid": l[2], "blink": l[3]})
	if id.begins_with("M_Leaf") or id.begins_with("M_Crop"):
		return _leaf(id)
	return _special(id, fallback)


static func _special(id: String, fallback: Material) -> Material:
	match id:
		"M_Sign":
			return _shader("atlas", {"atlas": _tex("sign_atlas.png"), "cells": Vector2(4, 16), "back_lit": 0.55})
		"M_Banner":
			return _shader("atlas", {"atlas": _tex("banner_atlas.png"), "cells": Vector2(1, 8), "back_lit": 0.0, "flap": 0.12})
		"M_Billboard":
			return _shader("atlas", {"atlas": _tex("billboard_atlas.png"), "cells": Vector2(2, 4), "back_lit": 0.7})
		"M_VehPaint":
			return _shader("tinted", {"rough": 0.28, "metal": 0.05, "coat": 0.7, "dust": 0.8, "uv_scale": 1.0})
		"M_Cloth":
			return _shader("tinted", {"detail_tex": _tex("T_Fabric_albedo.png"), "normal_tex": _tex("T_Fabric_normal.png"), "rough": 0.95, "uv_scale": 2.0})
		"M_Glass":
			return _glass()
		"M_Water":
			return _shader("water", {"macro_tex": macro_texture(), "normal_tex": _tex("T_Dirt_normal.png")})
		"M_VehTruckArt", "M_Ajrak":
			return _picture(id, fallback)
		"M_RoadAsphalt":
			return _road("Asphalt", 0.34, 1.0)
		"M_RoadBrick":
			return _road("BrickPaver", 0.55, 0.0)
		"M_RoadDirt":
			return _road("Dirt", 0.5, 0.5)
		"M_Pavement":
			return _road("BrickPaver", 0.4, 0.0)
	return null


static func _surface(d: Array, id: String) -> Material:
	var set_name: String = d[0]
	if not ResourceLoader.exists(T + "T_%s_albedo.png" % set_name):
		push_warning("MaterialLibrary: texture set %s missing for %s" % [set_name, id])
		return null
	return _shader("surface", {
		"albedo_tex": _tex("T_%s_albedo.png" % set_name), "normal_tex": _tex("T_%s_normal.png" % set_name),
		"orm_tex": _tex("T_%s_orm.png" % set_name), "macro_tex": macro_texture(),
		"uv_scale": Vector2(d[1], d[1]), "base": d[2], "tint_mode": float(d[3]), "rough_mul": d[4],
	})


static func _road(set_name: String, dust: float, tracks: float) -> Material:
	return _shader("road", {
		"albedo_tex": _tex("T_%s_albedo.png" % set_name), "normal_tex": _tex("T_%s_normal.png" % set_name),
		"orm_tex": _tex("T_%s_orm.png" % set_name), "dirt_tex": _tex("T_Dirt_albedo.png"),
		"macro_tex": macro_texture(), "dust": dust, "wheel_tracks": tracks,
	})


static func ground() -> Material:
	if not _cache.has("ground"):
		_cache["ground"] = _shader("ground", {"albedo_tex": _tex("T_Dirt_albedo.png"), "normal_tex": _tex("T_Dirt_normal.png"), "macro_tex": macro_texture()})
	return _cache["ground"]


static func _leaf(id: String) -> Material:
	var file := "T_%s_albedo.png" % id.trim_prefix("M_")
	if not ResourceLoader.exists(T + file):
		return null
	return _shader("leaf", {"albedo_tex": _tex(file), "sway": 0.05 if id.begins_with("M_Leaf") else 0.12})


static func _picture(id: String, fallback: Material) -> Material:
	var file := "T_Veh_TruckArt.png" if id == "M_VehTruckArt" else "T_Char_Ajrak.png"
	var m := StandardMaterial3D.new()
	if ResourceLoader.exists(T + file):
		m.albedo_texture = _tex(file)
	elif fallback is BaseMaterial3D:
		m.albedo_texture = (fallback as BaseMaterial3D).albedo_texture
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.42 if id == "M_VehTruckArt" else 0.95
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


static func _glass() -> Material:
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.09, 0.12, 0.13, 0.62)
	m.metallic = 0.35
	m.roughness = 0.06
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func _shader(file: String, params: Dictionary) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load(S + file + ".gdshader")
	for k: String in params:
		if params[k] != null:
			m.set_shader_parameter(k, params[k])
	return m


static func _tex(file: String) -> Texture2D:
	return load(T + file)


static func _mesh_nodes(root: Node) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	if root is MeshInstance3D:
		out.append(root)
	for c in root.find_children("*", "MeshInstance3D", true, false):
		out.append(c)
	return out
