extends Node
## Autoload "CityData": immutable access to the compiled OpenStreetMap city.

const FRONT_OFFSET := 3.0
const LANDMARK_KINDS: Array[String] = ["bazaar", "chowk", "scenic", "village", "field", "shop"]

var _data: Dictionary = {}
var _places: Dictionary = {}
var _districts: Array = []
var _raised: Array[Dictionary] = [] # {a, b, w} segments with height


func _ready() -> void:
	_load()


func data() -> Dictionary:
	return _data


func place(id: StringName) -> Dictionary:
	var key := String(id)
	if key.begins_with("district:"):
		return _district_place(key.trim_prefix("district:"))
	return _places.get(key, {})


func place_position(id: StringName) -> Vector3:
	var p := place(id)
	if p.is_empty():
		push_error("CityData: unknown place '%s'" % id)
		return Vector3.ZERO
	var pos := Contracts.to_world(p.x, p.y)
	if p.get("lot", false):
		pos += Vector3(0, 0, FRONT_OFFSET).rotated(Vector3.UP, Contracts.to_yaw(p.rot))
	pos.y = ground_height(pos)
	return pos


func place_yaw(id: StringName) -> float:
	return Contracts.to_yaw(place(id).get("rot", 0.0))


func places() -> Array:
	return _places.values()


func district_at(p: Vector3) -> StringName:
	var d := Contracts.to_data(p)
	var best := &""
	var best_ratio := 1.0
	for it: Dictionary in _districts:
		var ratio := d.distance_to(Vector2(it.x, it.y)) / float(it.r)
		if ratio < best_ratio:
			best_ratio = ratio
			best = StringName(it.id)
	return best


## Road surface under p. A point clearly below the flyover deck gets the lower ground.
func ground_height(p: Vector3) -> float:
	var q := Vector2(p.x, p.z)
	var best := 0.0
	for s in _raised:
		var a: Vector3 = s.a
		var b: Vector3 = s.b
		var pa := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - pa
		var t := clampf((q - pa).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		if q.distance_to(pa + ab * t) <= s.w:
			var h := lerpf(a.y, b.y, t)
			if h > best and p.y > h - 3.0:
				best = h
	return best


func _load() -> void:
	var text := FileAccess.get_file_as_string(Contracts.CITY_JSON)
	var parsed: Variant = JSON.parse_string(text)
	if not parsed is Dictionary:
		push_error("CityData: cannot read %s" % Contracts.CITY_JSON)
		return
	_data = parsed
	_districts = _data.districts
	var landmarks := {}
	for asset: String in _data.instances:
		if asset.begins_with("LANDMARK_"):
			for row: Array in _data.instances[asset]:
				landmarks["%.1f,%.1f" % [row[0], row[1]]] = true
	for p: Dictionary in _data.places:
		p["lot"] = landmarks.has("%.1f,%.1f" % [p.x, p.y])
		_places[p.id] = p
	for r: Dictionary in _data.roads:
		var pts: Array = r.pts
		for i in range(1, pts.size()):
			if pts[i - 1][2] > 0.02 or pts[i][2] > 0.02:
				_raised.append({
					"a": Contracts.to_world(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]),
					"b": Contracts.to_world(pts[i][0], pts[i][1], pts[i][2]),
					"w": float(r.width) * 0.5 + 0.9,
				})


func _district_place(id: String) -> Dictionary:
	for d: Dictionary in _districts:
		if d.id != id:
			continue
		var centre := Vector2(d.x, d.y)
		var best := centre
		var best_d := INF
		for n: Array in _data.graph.nodes:
			var q := Vector2(n[0], n[1])
			var dist := q.distance_squared_to(centre)
			if dist < best_d:
				best_d = dist
				best = q
		return {"id": "district:" + id, "name": d.name, "name_ur": d.name, "name_sd": d.name,
			"x": best.x, "y": best.y, "kind": "district", "rot": 0.0, "lot": false}
	return {}
