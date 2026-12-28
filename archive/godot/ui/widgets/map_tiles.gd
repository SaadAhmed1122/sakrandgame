class_name MapTiles
extends Node2D
## Draws MapIndex buckets as cached canvas items. Moving the map only changes
## the parent transform; a tile is drawn once, then shown or hidden.

var detail := true          ## buildings and fields
var _tiles := {}
var _ground_layer := Node2D.new()
var _road_layer := Node2D.new()   ## above every field, whatever the tile order
var _visible_rect := Rect2i()
var _style_scale := 1.0     ## pixels per metre the line widths were made for


func _init() -> void:
	add_child(_ground_layer)
	add_child(_road_layer)


## area: visible rectangle in map metres. px_per_m sets least line widths.
func show_area(area: Rect2, px_per_m: float) -> void:
	var ratio := px_per_m / _style_scale
	if ratio > 1.35 or ratio < 0.74:
		_style_scale = px_per_m
		for tile: Tile in _tiles.values():
			tile.restyle(_style_scale, detail)
	var a := MapIndex.key_of(area.position)
	var b := MapIndex.key_of(area.end)
	var rect := Rect2i(a, b - a + Vector2i.ONE)
	if rect == _visible_rect:
		return
	_visible_rect = rect
	for key: Vector2i in _tiles:
		_tiles[key].set_shown(rect.has_point(key))
	for x in range(rect.position.x, rect.end.x):
		for y in range(rect.position.y, rect.end.y):
			_ensure(Vector2i(x, y))


func tile_count() -> int:
	return _tiles.size()


func _ensure(key: Vector2i) -> void:
	if _tiles.has(key):
		return
	var content := MapIndex.shared().bucket(key)
	if content.is_empty():
		return
	var tile := Tile.new(content)
	tile.restyle(_style_scale, detail)
	_tiles[key] = tile
	_ground_layer.add_child(tile)
	_road_layer.add_child(tile.roads)


class Tile:
	extends Node2D

	var _content: Dictionary
	var _px := 1.0
	var _detail := true
	var _mesh: ArrayMesh
	var roads := Node2D.new()

	func _init(content: Dictionary) -> void:
		_content = content
		roads.draw.connect(_draw_roads)

	func set_shown(on: bool) -> void:
		visible = on
		roads.visible = on

	func restyle(px_per_m: float, with_detail: bool) -> void:
		_px = px_per_m
		_detail = with_detail
		queue_redraw()
		roads.queue_redraw()

	func _draw() -> void:
		for f: Dictionary in _content.fields:
			draw_colored_polygon(f.poly, MapIndex.CROPS.get(f.crop, MapIndex.GROUND))
		for c: Dictionary in _content.canals:
			draw_polyline(c.pts, MapIndex.WATER, maxf(c.width, 2.0 / _px), true)
		if _detail and _px > 0.16 and not _content.buildings.is_empty():
			draw_mesh(_building_mesh(), null)

	func _draw_roads() -> void:
		var target := roads
		for r: Dictionary in _content.rails:
			target.draw_polyline(r.pts, MapIndex.RAIL, maxf(3.0, 1.6 / _px), true)
		for rank in 4:
			for r: Dictionary in _content.roads:
				var style: Array = MapIndex.ROAD_STYLE.get(r.cls, MapIndex.ROAD_STYLE.residential)
				if style[0] != rank:
					continue
				var w := maxf(r.width * 0.8, style[2] / _px)
				target.draw_polyline(r.pts, style[1], w, true)
				if w * _px > 3.0:
					target.draw_circle(r.pts[0], w * 0.5, style[1], true, -1.0, true)
					target.draw_circle(r.pts[-1], w * 0.5, style[1], true, -1.0, true)

	func _building_mesh() -> ArrayMesh:
		if _mesh == null:
			var arrays := []
			arrays.resize(Mesh.ARRAY_MAX)
			arrays[Mesh.ARRAY_VERTEX] = _content.buildings
			var colors := PackedColorArray()
			colors.resize(_content.buildings.size())
			colors.fill(MapIndex.BUILDING)
			arrays[Mesh.ARRAY_COLOR] = colors
			_mesh = ArrayMesh.new()
			_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		return _mesh
