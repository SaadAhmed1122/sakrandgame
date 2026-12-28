class_name CityIndex
extends RefCounted
## Sorts all city.json instances into 128 m cells and prepares MultiMesh buffers. Safe to run on a worker thread.

const CELL := 128.0
const STRIDE := 16 # 12 transform + 4 custom floats
const CROP_TILE := 42.0

const CROP_HEIGHT := {"sugarcane": 2.7, "cotton": 0.95, "wheat": 0.85, "banana": 3.0, "forest": 5.0}
const CROP_COLOR := {
	"sugarcane": Color(0.30, 0.40, 0.12), "cotton": Color(0.27, 0.37, 0.15), "wheat": Color(0.62, 0.49, 0.20),
	"banana": Color(0.21, 0.36, 0.11), "forest": Color(0.14, 0.21, 0.08),
}

## cell -> asset -> PackedFloat32Array buffer
var near: Dictionary = {}
var props: Dictionary = {}
var trees: Dictionary = {}
## cell -> far box buffer
var boxes: Dictionary = {}
## cell -> Array of {crop, rect: Rect2 (Godot xz), slab: Vector2i(region), index}
var crops: Dictionary = {}
var slabs: Dictionary = {} # region -> buffer
var lamps: PackedVector3Array = []
var landmarks: Array[Dictionary] = []
var wires: Dictionary = {} # cell -> PackedVector3Array of line points


static func cell_of(x: float, z: float) -> Vector2i:
	return Vector2i(floori(x / CELL), floori(z / CELL))


func build(city: Dictionary) -> void:
	var heights := {}
	for asset: String in city.instances:
		for row: Array in city.instances[asset]:
			_add_instance(asset, row, heights)
	for f: Dictionary in city.fields:
		_add_field(f)
	for chain: Array in city.wires:
		_add_wires(chain)


func _add_instance(asset: String, row: Array, _h: Dictionary) -> void:
	var pos := Contracts.to_world(row[0], row[1])
	var yaw := Contracts.to_yaw(row[2])
	if asset.begins_with("LANDMARK_"):
		landmarks.append({"asset": asset, "position": pos, "yaw": yaw})
		return
	var cell := cell_of(pos.x, pos.z)
	var scale: float = row[3]
	var bucket := near if asset.begins_with("BLDG_") else trees if asset.begins_with("TREE_") else props
	var custom := Color(row[4], 0, 0, 0)
	_push(bucket, cell, asset, Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * scale), pos), custom)
	if asset == "PROP_StreetLight":
		lamps.append(pos + Vector3(0, 6.8, 1.7).rotated(Vector3.UP, yaw))
	if asset.begins_with("BLDG_"):
		_push_box(cell, asset, pos, yaw, int(row[4]))


func _push(bucket: Dictionary, cell: Vector2i, asset: String, t: Transform3D, custom: Color) -> void:
	if not bucket.has(cell):
		bucket[cell] = {}
	var by_asset: Dictionary = bucket[cell]
	if not by_asset.has(asset):
		by_asset[asset] = PackedFloat32Array()
	var buf: PackedFloat32Array = by_asset[asset]
	buf.append_array(row_of(t, custom))
	by_asset[asset] = buf


static func row_of(t: Transform3D, c: Color) -> PackedFloat32Array:
	var b := t.basis
	var o := t.origin
	return PackedFloat32Array([b.x.x, b.y.x, b.z.x, o.x, b.x.y, b.y.y, b.z.y, o.y, b.x.z, b.y.z, b.z.z, o.z, c.r, c.g, c.b, c.a])


func _push_box(cell: Vector2i, asset: String, pos: Vector3, yaw: float, variant: int) -> void:
	var n := int(asset.right(2))
	var shop := asset.contains("Shop")
	var h := 4.2
	if shop:
		h = 4.4 if n <= 4 or n >= 11 else 7.6 if n <= 8 else 10.6
	else:
		h = 3.9 if n <= 6 else 7.2
	var size := Vector3(4.0, h, 7.0) if shop else Vector3(9.0, h, 10.0)
	var palette: Array[Color] = [Color(0.50, 0.39, 0.27), Color(0.57, 0.48, 0.36), Color(0.44, 0.35, 0.26), Color(0.62, 0.55, 0.43), Color(0.47, 0.43, 0.37), Color(0.55, 0.42, 0.31)]
	var col := palette[(variant * 5 + n) % palette.size()]
	var basis := Basis(Vector3.UP, yaw)
	# unit box: x -0.5..0.5, y 0..1, z -1..0 (front at 0)
	var t := Transform3D(Basis(basis.x * size.x, basis.y * size.y, basis.z * size.z), pos)
	var seed_value := (float(variant) + 0.5) / 64.0 * 0.49 + (0.0 if shop else 0.5)
	var buf: PackedFloat32Array = boxes.get(cell, PackedFloat32Array())
	buf.append_array(row_of(t, Color(col.r, col.g, col.b, seed_value)))
	boxes[cell] = buf


func _add_field(f: Dictionary) -> void:
	var lo := Vector2(INF, INF)
	var hi := Vector2(-INF, -INF)
	for p: Array in f.poly:
		var w := Contracts.to_world(p[0], p[1])
		lo = lo.min(Vector2(w.x, w.z))
		hi = hi.max(Vector2(w.x, w.z))
	var size := hi - lo
	var nx := maxi(1, roundi(size.x / CROP_TILE))
	var nz := maxi(1, roundi(size.y / CROP_TILE))
	var h: float = CROP_HEIGHT.get(f.crop, 1.0)
	var col: Color = CROP_COLOR.get(f.crop, Color(0.3, 0.4, 0.15))
	for i in nx:
		for j in nz:
			var tile := Rect2(lo + Vector2(size.x * i / nx, size.y * j / nz), Vector2(size.x / nx, size.y / nz))
			var c := tile.get_center()
			var region := Vector2i(floori(c.x / 1024.0), floori(c.y / 1024.0))
			var buf: PackedFloat32Array = slabs.get(region, PackedFloat32Array())
			var index := buf.size() / STRIDE
			var t := slab_transform(tile, h)
			buf.append_array(row_of(t, col))
			slabs[region] = buf
			var cell := cell_of(c.x, c.y)
			if not crops.has(cell):
				crops[cell] = []
			(crops[cell] as Array).append({"crop": f.crop, "rect": tile, "region": region, "index": index, "height": h})


static func slab_transform(tile: Rect2, h: float) -> Transform3D:
	var c := tile.get_center()
	return Transform3D(Basis.from_scale(Vector3(tile.size.x, h * 0.88, tile.size.y)), Vector3(c.x, 0, c.y + tile.size.y * 0.5))


func _add_wires(chain: Array) -> void:
	for i in range(1, chain.size()):
		var a := Contracts.to_world(chain[i - 1][0], chain[i - 1][1], 7.6)
		var b := Contracts.to_world(chain[i][0], chain[i][1], 7.6)
		var length := a.distance_to(b)
		if length > 60.0 or length < 4.0:
			continue
		var side := (b - a).cross(Vector3.UP).normalized()
		var cell := cell_of((a.x + b.x) * 0.5, (a.z + b.z) * 0.5)
		var pts: PackedVector3Array = wires.get(cell, PackedVector3Array())
		for k in 5: # three mains, two low tangled service lines
			var off: float = [-0.9, 0.0, 0.9, 0.12, -0.1][k]
			var drop: float = [0.0, 0.0, 0.0, -1.1, -1.5][k]
			var sag: float = [0.55, 0.62, 0.5, 1.15, 0.85][k] * length / 32.0
			_span(pts, a + side * off + Vector3.UP * drop, b + side * off * (1.0 if k < 3 else -1.0) + Vector3.UP * drop, sag)
		wires[cell] = pts


func _span(pts: PackedVector3Array, a: Vector3, b: Vector3, sag: float) -> void:
	const SEGMENTS := 7
	var prev := a
	for s in range(1, SEGMENTS + 1):
		var t := float(s) / SEGMENTS
		var p := a.lerp(b, t) - Vector3.UP * sag * 4.0 * t * (1.0 - t)
		pts.append(prev)
		pts.append(p)
		prev = p
