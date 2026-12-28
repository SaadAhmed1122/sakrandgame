class_name MapIndex
extends RefCounted
## City geometry sorted into square buckets for map drawing. Built once from
## CityData and shared by the minimap and the full map.
## Map space: metres, x = east, y = south (Godot x and z).

const BUCKET := 256.0
const MAX_PIECE := 128.0

const GROUND := Color("151f49")
const BUILDING := Color("33427e")
const WATER := Color("3fa9ad")
const RAIL := Color("c98f86")
const CROPS := {
	"sugarcane": Color("20485a"), "cotton": Color("2f4568"), "wheat": Color("47485a"),
	"banana": Color("1d5353"), "forest": Color("174a4a"),
}
## cls -> [draw rank, colour, least width in pixels]
const ROAD_STYLE := {
	"trunk": [3, Color("f0b550"), 3.6], "trunk_link": [2, Color("f0b550"), 2.2],
	"primary": [3, Color("f5ebd6"), 3.0], "primary_link": [2, Color("f5ebd6"), 2.0],
	"secondary": [2, Color("e6dcc9"), 2.4], "tertiary": [2, Color("d9cfc0"), 2.0],
	"unclassified": [1, Color("a9a8b8"), 1.3], "living_street": [1, Color("a9a8b8"), 1.1],
	"residential": [0, Color("8a8db0"), 0.8], "service": [0, Color("777ba3"), 0.7],
	"track": [0, Color("7c7a78"), 0.7],
}

static var _shared: MapIndex

var bounds := Rect2()
var _buckets := {}


static func shared() -> MapIndex:
	if _shared == null:
		_shared = MapIndex.new()
		_shared._build(CityData.data())
	return _shared


func bucket(key: Vector2i) -> Dictionary:
	return _buckets.get(key, {})


func keys() -> Array:
	return _buckets.keys()


static func key_of(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / BUCKET), floori(p.y / BUCKET))


func _build(city: Dictionary) -> void:
	if city.is_empty():
		push_error("MapIndex: no city data, the map stays empty")
		return
	var b: Array = city.bounds
	bounds = Rect2(b[0], -b[3], b[2] - b[0], b[3] - b[1])
	for road: Dictionary in city.roads:
		_add_line("roads", road.pts, float(road.width), road.cls)
	for canal: Dictionary in city.canals:
		_add_line("canals", canal.pts, float(canal.width), "canal")
	for rail: Dictionary in city.rails:
		_add_line("rails", rail.pts, 3.0, "rail")
	for field: Dictionary in city.fields:
		_add_field(field)
	for asset: String in city.instances:
		if asset.begins_with("BLDG_"):
			var size := Vector2(4.0, 7.0) if asset.contains("Shop") else Vector2(9.0, 10.0)
			for row: Array in city.instances[asset]:
				_add_building(row, size)


func _slot(key: Vector2i) -> Dictionary:
	if not _buckets.has(key):
		_buckets[key] = {"roads": [], "canals": [], "rails": [], "fields": [], "buildings": PackedVector2Array()}
	return _buckets[key]


## Splits a polyline into pieces that each belong to one bucket. Neighbouring
## pieces share their end point, so round caps hide the joint.
func _add_line(layer: String, pts: Array, width: float, cls: String) -> void:
	var piece := PackedVector2Array()
	var current := Vector2i(1 << 20, 0)
	for i in range(1, pts.size()):
		var a := Vector2(pts[i - 1][0], -pts[i - 1][1])
		var b := Vector2(pts[i][0], -pts[i][1])
		var steps := maxi(1, ceili(a.distance_to(b) / MAX_PIECE))
		for s in steps:
			var p := a.lerp(b, float(s) / steps)
			var q := a.lerp(b, float(s + 1) / steps)
			var key := key_of((p + q) * 0.5)
			if key != current:
				_flush(layer, current, piece, width, cls)
				piece = PackedVector2Array([p])
				current = key
			piece.append(q)
	_flush(layer, current, piece, width, cls)


func _flush(layer: String, key: Vector2i, piece: PackedVector2Array, width: float, cls: String) -> void:
	if piece.size() >= 2:
		_slot(key)[layer].append({"pts": piece, "width": width, "cls": cls})


func _add_field(field: Dictionary) -> void:
	var poly := PackedVector2Array()
	var centre := Vector2.ZERO
	for p: Array in field.poly:
		poly.append(Vector2(p[0], -p[1]))
		centre += poly[-1]
	if poly.size() < 3 or Geometry2D.triangulate_polygon(poly).is_empty():
		return
	_slot(key_of(centre / poly.size())).fields.append({"poly": poly, "crop": field.crop})


## Footprint: origin at the centre of the front face, body behind it.
func _add_building(row: Array, size: Vector2) -> void:
	var at := Vector2(row[0], -row[1])
	var turn := -deg_to_rad(float(row[2]))
	var half := size.x * 0.5
	var c: Array[Vector2] = []
	for corner: Vector2 in [Vector2(-half, 0), Vector2(half, 0), Vector2(half, -size.y), Vector2(-half, -size.y)]:
		c.append(at + corner.rotated(turn))
	var slot := _slot(key_of(at))
	var tris: PackedVector2Array = slot.buildings
	tris.append_array(PackedVector2Array([c[0], c[1], c[2], c[0], c[2], c[3]]))
	slot.buildings = tris
