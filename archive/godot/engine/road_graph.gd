extends Node
## Autoload "RoadGraph". Read-only road network from city.json: nearest
## queries, left-hand lanes and A* routes. All positions are in Godot space and
## lie on the road surface, including the flyover.

const CELL := 64.0
const TWO_LANE_WIDTH := 8.0
## Height differences up to HEIGHT_SLACK cost nothing. Beyond that each metre
## counts as HEIGHT_COST horizontal metres, so a car below the 6.6 m flyover
## snaps to a ground road rather than to the deck above it.
const HEIGHT_SLACK := 2.0
const HEIGHT_COST := 25.0
## GPS preference per class. Values must be 1 or more to keep A* admissible.
const CLASS_COST := {
	"trunk": 1.0, "trunk_link": 1.0, "primary": 1.0, "primary_link": 1.0,
	"secondary": 1.05, "tertiary": 1.1, "unclassified": 1.2,
	"residential": 1.35, "living_street": 1.6, "service": 1.6, "track": 2.0,
}
const DEFAULT_CLASS_COST := 1.5

var _pos := PackedVector3Array()
var _component := PackedInt32Array()
var _main_component := -1
var _edge_a := PackedInt32Array()
var _edge_b := PackedInt32Array()
var _edge_len := PackedFloat32Array()
var _edge_cost := PackedFloat32Array()
var _edge_oneway := PackedByteArray()
var _edge_info: Array[Dictionary] = []
var _out: Array[PackedInt32Array] = []
var _all: Array[PackedInt32Array] = []
## Vector2i(a, b) -> edge, both directions; the legal direction wins.
var _edge_by_pair: Dictionary[Vector2i, int] = {}
var _node_cells: Dictionary[Vector2i, PackedInt32Array] = {}
var _edge_cells: Dictionary[Vector2i, PackedInt32Array] = {}
var _cell_low := Vector2i.ZERO
var _cell_high := Vector2i.ZERO
var _legal := AStar3D.new()
var _any := AStar3D.new()


## Replaces the graph. Invalid edges are reported and skipped.
func build(city: Dictionary) -> void:
	_clear()
	var graph: Variant = city.get("graph")
	var roads: Variant = city.get("roads")
	if graph is not Dictionary or roads is not Array \
			or graph.get("nodes") is not Array or graph.get("edges") is not Array:
		push_error("RoadGraph: city data has no roads or graph")
		return
	for n: Array in graph.nodes:
		_add_node(Contracts.to_world(n[0], n[1], n[2] if n.size() > 2 else 0.0))
	var skipped := 0
	for e: Array in graph.edges:
		if not _add_edge(e, roads):
			skipped += 1
	if skipped > 0:
		push_error("RoadGraph: skipped %d invalid edges" % skipped)
	_find_components()
	_measure_extent()


func is_empty() -> bool:
	return _pos.is_empty()


func node_count() -> int:
	return _pos.size()


func edge_count() -> int:
	return _edge_a.size()


func node_position(id: int) -> Vector3:
	if id < 0 or id >= _pos.size():
		push_error("RoadGraph: no node %d" % id)
		return Vector3.ZERO
	return _pos[id]


## Nodes that traffic may drive to. Empty where a one-way road leaves the map.
func neighbours(id: int) -> PackedInt32Array:
	return _out[id] if id >= 0 and id < _out.size() else PackedInt32Array()


## Neighbours ignoring one-way rules, for people on foot.
func neighbours_any(id: int) -> PackedInt32Array:
	return _all[id] if id >= 0 and id < _all.size() else PackedInt32Array()


func edge_between(a: int, b: int) -> int:
	return _edge_by_pair.get(Vector2i(a, b), -1)


## {a, b, length, cls, width, road, oneway}. Read-only.
func edge_info(edge: int) -> Dictionary:
	if edge < 0 or edge >= _edge_info.size():
		push_error("RoadGraph: no edge %d" % edge)
		return {}
	return _edge_info[edge]


## Lanes available in one direction of travel.
func lane_count(edge: int) -> int:
	var info := edge_info(edge)
	if info.is_empty():
		return 0
	return 2 if info.oneway and info.width >= TWO_LANE_WIDTH else 1


## Centre of a lane. t runs 0..1 from from_node. Lane 0 is the slow lane at the
## left kerb; higher lanes are further right.
func lane_position(edge: int, from_node: int, t: float, lane: int = 0) -> Vector3:
	var info := edge_info(edge)
	if info.is_empty():
		return Vector3.ZERO
	if from_node != info.a and from_node != info.b:
		push_error("RoadGraph: node %d is not on edge %d" % [from_node, edge])
		return Vector3.ZERO
	var start := _pos[from_node]
	var end := _pos[info.b if from_node == info.a else info.a]
	var flat := Vector3(end.x - start.x, 0.0, end.z - start.z).normalized()
	var left := Vector3.UP.cross(flat)
	var width: float = info.width
	var lanes := lane_count(edge)
	var usable := width if info.oneway else width * 0.5
	var lane_width := usable / lanes
	var offset := width * 0.5 - lane_width * (clampi(lane, 0, lanes - 1) + 0.5)
	return start.lerp(end, clampf(t, 0.0, 1.0)) + left * offset


## Nearest node, preferring the same level. -1 when the graph is empty.
func nearest_node(p: Vector3) -> int:
	var best := -1
	var best_cost := INF
	var centre := _cell(p)
	for ring in _max_ring_from(centre) + 1:
		if best_cost <= _ring_distance(p, centre, ring):
			break
		for cell in _ring_cells(centre, ring):
			for id in _node_cells.get(cell, PackedInt32Array()):
				var cost := _cost(p, _pos[id])
				if cost < best_cost:
					best_cost = cost
					best = id
	return best


## {position, edge, t, distance}: the closest centre-line point on the same
## level. distance is horizontal; t runs from edge a to b. {} when empty.
func nearest_on_road(p: Vector3) -> Dictionary:
	return _nearest_edge_point(p, -1)


## Route for the GPS along road centre lines, from and to projected onto the
## road. One-way rules are ignored only when no legal route exists.
func find_path(from: Vector3, to: Vector3) -> PackedVector3Array:
	var start := _nearest_edge_point(from, -1)
	var goal := _nearest_edge_point(to, -1)
	if start.is_empty() or goal.is_empty():
		return PackedVector3Array()
	if _component[_edge_a[start.edge]] != _component[_edge_a[goal.edge]]:
		# One end is on an isolated road: use the main network instead.
		start = _nearest_edge_point(from, _main_component)
		goal = _nearest_edge_point(to, _main_component)
	var path := _route(start, goal, _legal, true)
	return path if not path.is_empty() else _route(start, goal, _any, false)


## Node ids from a to b, empty when there is no route at all.
func find_node_path(a: int, b: int) -> PackedInt32Array:
	if a < 0 or b < 0 or a >= _pos.size() or b >= _pos.size():
		return PackedInt32Array()
	var path := _legal.get_id_path(a, b)
	return path if not path.is_empty() else _any.get_id_path(a, b)


## Random connected node whose horizontal distance is in rmin..rmax, or -1.
func random_node_near(p: Vector3, rmin: float, rmax: float,
		rng: RandomNumberGenerator) -> int:
	var chosen := -1
	var seen := 0
	var low := _cell(p - Vector3(rmax, 0.0, rmax))
	var high := _cell(p + Vector3(rmax, 0.0, rmax))
	for cx in range(low.x, high.x + 1):
		for cy in range(low.y, high.y + 1):
			for id in _node_cells.get(Vector2i(cx, cy), PackedInt32Array()):
				var d := Vector2(_pos[id].x - p.x, _pos[id].z - p.z).length()
				if d < rmin or d > rmax or _component[id] != _main_component:
					continue
				seen += 1
				if rng.randi_range(1, seen) == 1:
					chosen = id
	return chosen


# --- Building ---

func _clear() -> void:
	_pos.clear()
	_component.clear()
	_main_component = -1
	_edge_a.clear()
	_edge_b.clear()
	_edge_len.clear()
	_edge_cost.clear()
	_edge_oneway.clear()
	_edge_info.clear()
	_out.clear()
	_all.clear()
	_edge_by_pair.clear()
	_node_cells.clear()
	_edge_cells.clear()
	_legal.clear()
	_any.clear()


func _add_node(p: Vector3) -> void:
	var id := _pos.size()
	_pos.append(p)
	_out.append(PackedInt32Array())
	_all.append(PackedInt32Array())
	_legal.add_point(id, p, 2.0)
	_any.add_point(id, p, 2.0)
	_push_cell(_node_cells, _cell(p), id)


func _add_edge(e: Array, roads: Array) -> bool:
	if e.size() < 5:
		return false
	var a := int(e[0])
	var b := int(e[1])
	var road := int(e[4])
	if a == b or mini(a, b) < 0 or maxi(a, b) >= _pos.size() \
			or road < 0 or road >= roads.size():
		return false
	var edge := _edge_a.size()
	var cls := String(e[3])
	var oneway := bool(roads[road].get("oneway", false))
	var cost: float = CLASS_COST.get(cls, DEFAULT_CLASS_COST)
	var length := _pos[a].distance_to(_pos[b])
	_edge_a.append(a)
	_edge_b.append(b)
	_edge_len.append(length)
	_edge_cost.append(cost)
	_edge_oneway.append(int(oneway))
	var info := {"a": a, "b": b, "length": length, "cls": cls, "road": road,
		"width": float(roads[road].get("width", 5.0)), "oneway": oneway}
	info.make_read_only()
	_edge_info.append(info)
	_link(a, b, edge, cost, oneway)
	_hash_edge(edge, _pos[a], _pos[b])
	return true


func _link(a: int, b: int, edge: int, cost: float, oneway: bool) -> void:
	_out[a].append(b)
	_all[a].append(b)
	_all[b].append(a)
	_legal.connect_points(a, b, not oneway)
	_any.connect_points(a, b, true)
	_edge_by_pair[Vector2i(a, b)] = edge
	if not oneway:
		_out[b].append(a)
	if not oneway or not _edge_by_pair.has(Vector2i(b, a)):
		_edge_by_pair[Vector2i(b, a)] = edge
	# AStar3D weighs nodes, not edges: a node takes its best road's cost.
	for id: int in [a, b]:
		if cost < _legal.get_point_weight_scale(id):
			_legal.set_point_weight_scale(id, cost)
			_any.set_point_weight_scale(id, cost)


func _hash_edge(edge: int, a: Vector3, b: Vector3) -> void:
	# Hash the bounding box of short pieces: no touched cell can be missed.
	var steps := ceili(a.distance_to(b) / (CELL * 0.5)) + 1
	for i in steps:
		var p := _cell(a.lerp(b, float(i) / steps))
		var q := _cell(a.lerp(b, float(i + 1) / steps))
		for cx in range(mini(p.x, q.x), maxi(p.x, q.x) + 1):
			for cy in range(mini(p.y, q.y), maxi(p.y, q.y) + 1):
				_push_cell(_edge_cells, Vector2i(cx, cy), edge)


func _push_cell(cells: Dictionary[Vector2i, PackedInt32Array], cell: Vector2i,
		id: int) -> void:
	# Packed arrays are values inside a Dictionary, so write the copy back.
	var ids: PackedInt32Array = cells.get(cell, PackedInt32Array())
	if ids.is_empty() or ids[-1] != id:
		ids.append(id)
		cells[cell] = ids


func _find_components() -> void:
	_component.resize(_pos.size())
	_component.fill(-1)
	var best_size := 0
	var count := 0
	for seed_id in _pos.size():
		if _component[seed_id] != -1:
			continue
		var stack := PackedInt32Array([seed_id])
		_component[seed_id] = count
		var size := 0
		while not stack.is_empty():
			var id := stack[-1]
			stack.resize(stack.size() - 1)
			size += 1
			for other in _all[id]:
				if _component[other] == -1:
					_component[other] = count
					stack.append(other)
		if size > best_size:
			best_size = size
			_main_component = count
		count += 1


# --- Spatial queries ---

func _measure_extent() -> void:
	var first := true
	for cell: Vector2i in _edge_cells.keys() + _node_cells.keys():
		_cell_low = cell if first else _cell_low.min(cell)
		_cell_high = cell if first else _cell_high.max(cell)
		first = false


func _cell(p: Vector3) -> Vector2i:
	return Vector2i(floori(p.x / CELL), floori(p.z / CELL))


## Rings needed to be sure that the whole map was searched.
func _max_ring_from(centre: Vector2i) -> int:
	if _pos.is_empty():
		return -1
	var reach := (centre - _cell_low).abs().max((_cell_high - centre).abs())
	return maxi(reach.x, reach.y)


## Lower bound of the distance from p to anything in this ring.
func _ring_distance(p: Vector3, centre: Vector2i, ring: int) -> float:
	if ring == 0:
		return 0.0
	var x := p.x - centre.x * CELL
	var z := p.z - centre.y * CELL
	return (ring - 1) * CELL + minf(minf(x, CELL - x), minf(z, CELL - z))


func _ring_cells(centre: Vector2i, ring: int) -> Array[Vector2i]:
	if ring == 0:
		return [centre]
	var cells: Array[Vector2i] = []
	for i in range(-ring, ring):
		cells.append(centre + Vector2i(i, -ring))
		cells.append(centre + Vector2i(ring, i))
		cells.append(centre + Vector2i(-i, ring))
		cells.append(centre + Vector2i(-ring, -i))
	return cells


func _cost(p: Vector3, q: Vector3) -> float:
	var climb := maxf(absf(p.y - q.y) - HEIGHT_SLACK, 0.0)
	return Vector2(p.x - q.x, p.z - q.z).length() + climb * HEIGHT_COST


## component -1 accepts every road.
func _nearest_edge_point(p: Vector3, component: int) -> Dictionary:
	var best := -1
	var best_t := 0.0
	var best_cost := INF
	var centre := _cell(p)
	for ring in _max_ring_from(centre) + 1:
		if best_cost <= _ring_distance(p, centre, ring):
			break
		for cell in _ring_cells(centre, ring):
			for edge in _edge_cells.get(cell, PackedInt32Array()):
				if component != -1 and _component[_edge_a[edge]] != component:
					continue
				var a := _pos[_edge_a[edge]]
				var d := _pos[_edge_b[edge]] - a
				var along := (p.x - a.x) * d.x + (p.z - a.z) * d.z
				var t := clampf(along / maxf(d.x * d.x + d.z * d.z, 0.0001), 0.0, 1.0)
				var cost := _cost(p, a + d * t)
				if cost < best_cost:
					best_cost = cost
					best = edge
					best_t = t
	if best == -1:
		return {}
	var hit := _pos[_edge_a[best]].lerp(_pos[_edge_b[best]], best_t)
	return {"position": hit, "edge": best, "t": best_t,
		"distance": Vector2(p.x - hit.x, p.z - hit.z).length()}


# --- Routing ---

## Tries every way of leaving the start edge and entering the goal edge and
## keeps the cheapest. Empty when none connects.
func _route(start: Dictionary, goal: Dictionary, astar: AStar3D,
		legal: bool) -> PackedVector3Array:
	var from_edge: int = start.edge
	var to_edge: int = goal.edge
	if from_edge == to_edge and (goal.t >= start.t or not legal
			or not _edge_oneway[from_edge]):
		return PackedVector3Array([start.position, goal.position])
	var best := PackedInt32Array()
	var best_cost := INF
	for exit in _edge_ends(from_edge, legal, true):
		for entry in _edge_ends(to_edge, legal, false):
			var ids := astar.get_id_path(exit, entry)
			if ids.is_empty():
				continue
			var cost := _path_cost(ids)
			cost += start.position.distance_to(_pos[exit]) * _edge_cost[from_edge]
			cost += goal.position.distance_to(_pos[entry]) * _edge_cost[to_edge]
			if cost < best_cost:
				best_cost = cost
				best = ids
	if best.is_empty():
		return PackedVector3Array()
	var points := PackedVector3Array([start.position])
	for id in best:
		if points[-1].distance_squared_to(_pos[id]) > 0.01:
			points.append(_pos[id])
	if points[-1].distance_squared_to(goal.position) > 0.01:
		points.append(goal.position)
	return points


func _edge_ends(edge: int, legal: bool, leaving: bool) -> PackedInt32Array:
	if legal and _edge_oneway[edge]:
		return PackedInt32Array([_edge_b[edge] if leaving else _edge_a[edge]])
	return PackedInt32Array([_edge_a[edge], _edge_b[edge]])


func _path_cost(ids: PackedInt32Array) -> float:
	var total := 0.0
	for i in range(1, ids.size()):
		var edge: int = _edge_by_pair[Vector2i(ids[i - 1], ids[i])]
		total += _edge_len[edge] * _edge_cost[edge]
	return total
