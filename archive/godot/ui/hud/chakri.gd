class_name HudChakri
extends Control
## The instrument: a heading-up map disc inside a painted truck-wheel ring.
## On foot the ring shows stamina, in a vehicle it is the speedometer.

const DISC := 128.0          ## map radius in pixels
const RING := 20.0
const SWEEP_FROM := PI * 0.75
const SWEEP := PI * 1.5
const FOOT_SCALE := 1.15     ## pixels per metre

var _clip := Control.new()
var _map := Node2D.new()
var _tiles := MapTiles.new()
var _route := Line2D.new()
var _overlay := Control.new()
var _zoom := FOOT_SCALE
var _heading := 0.0
var _ring_value := -1.0
var _was_vehicle := false
var _missions: Array[Vector2] = []
var _poll := 0.0
var _waypoint := Vector2.INF


func _ready() -> void:
	var side := (DISC + RING + 8.0) * 2.0
	custom_minimum_size = Vector2(side, side)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_clip.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	_clip.draw.connect(func() -> void: _clip.draw_circle(_clip.size * 0.5, DISC, MapIndex.GROUND, true, -1.0, true))
	for c: Control in [_clip, _overlay]:
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(c)
		UiKit.full_rect(c)
	_route.default_color = UiTokens.MARIGOLD
	_route.joint_mode = Line2D.LINE_JOINT_ROUND
	_map.add_child(_tiles)
	_map.add_child(_route)
	_clip.add_child(_map)
	_overlay.draw.connect(_draw_overlay)
	Events.gps_route_changed.connect(set_route)
	Events.request_waypoint.connect(func(p: Vector3) -> void: _waypoint = Vector2(p.x, p.z))
	Events.request_clear_waypoint.connect(func() -> void: _waypoint = Vector2.INF)


func set_route(points: PackedVector3Array) -> void:
	var flat := PackedVector2Array()
	for p in points:
		flat.append(Vector2(p.x, p.z))
	_route.points = flat


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	var p := GameState.player
	var v := GameState.vehicle
	var target_zoom := FOOT_SCALE
	if p.in_vehicle:
		target_zoom = lerpf(0.95, 0.42, clampf(absf(v.speed_kmh) / 100.0, 0.0, 1.0))
	_zoom = lerpf(_zoom, target_zoom, 1.0 - exp(-2.0 * delta))
	_heading = lerp_angle(_heading, _view_yaw(p.yaw), 1.0 - exp(-14.0 * delta))
	var at := Vector2(p.position.x, p.position.z)
	_map.transform = Transform2D(_heading - PI, Vector2.ONE * _zoom, 0.0, Vector2.ZERO)
	_map.position = _clip.size * 0.5 - _map.transform.basis_xform(at)
	var reach := DISC / _zoom
	_tiles.show_area(Rect2(at - Vector2.ONE * reach, Vector2.ONE * reach * 2.0), _zoom)
	_route.width = 7.0 / _zoom
	_poll -= delta
	if _poll <= 0.0:
		_poll = 1.0
		_find_missions()
	_overlay.queue_redraw()
	var ring := clampf(absf(v.speed_kmh) / 160.0, 0.0, 1.0) if p.in_vehicle else p.stamina
	if absf(ring - _ring_value) > 0.004 or p.in_vehicle != _was_vehicle:
		_ring_value = ring
		_was_vehicle = p.in_vehicle
		queue_redraw()


## The camera decides what is "up"; without one, the player does.
func _view_yaw(fallback: float) -> float:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return fallback
	var f := -cam.global_basis.z
	return atan2(f.x, f.z) if Vector2(f.x, f.z).length() > 0.1 else fallback


func _find_missions() -> void:
	_missions.clear()
	if GameState.mission != null:
		return
	for m: Dictionary in MissionManager.list():
		if int(m.status) == Contracts.MissionStatus.AVAILABLE and not str(m.get("place", "")).is_empty():
			var at := CityData.place_position(StringName(m.place))
			_missions.append(Vector2(at.x, at.z))


func _draw() -> void:
	var c := size * 0.5
	var r := DISC + RING * 0.5 + 1.0
	draw_circle(c, DISC + RING + 6.0, UiTokens.INK, true, -1.0, true)
	draw_circle(c, DISC + RING + 3.0, UiTokens.BONE, false, 2.0, true)
	draw_arc(c, r, 0, TAU, 96, UiTokens.MADDER_DEEP, RING - 3.0, true)
	draw_arc(c, r, SWEEP_FROM, SWEEP_FROM + SWEEP, 80, UiTokens.INDIGO, RING - 7.0, true)
	var col := UiTokens.MARIGOLD if _was_vehicle else UiTokens.TURQUOISE
	if not _was_vehicle and _ring_value < 0.25:
		col = UiTokens.CORAL
	if _ring_value > 0.004:
		draw_arc(c, r, SWEEP_FROM, SWEEP_FROM + SWEEP * _ring_value, 80, col, RING - 7.0, true)
	for i in 9:
		var d := Vector2.from_angle(SWEEP_FROM + SWEEP * i / 8.0)
		draw_line(c + d * (DISC + 2.0), c + d * (DISC + RING), UiTokens.BONE, 2.0, true)
	for i in 5: # painted dots along the closed bottom of the ring
		var d := Vector2.from_angle(PI * 0.25 + (PI * 0.5) * (i + 1) / 6.0)
		draw_circle(c + d * r, 3.0, UiTokens.BONE, true, -1.0, true)


func _draw_overlay() -> void:
	var c := _overlay.size * 0.5
	_overlay.draw_circle(c, DISC, UiTokens.BONE, false, 2.5, true)
	for m in _missions:
		_blip(m, func(at: Vector2, edge: bool) -> void: MapIcons.badge(_overlay, at, 9.0 if edge else 13.0, "mission"))
	if _waypoint != Vector2.INF:
		_blip(_waypoint, _draw_waypoint)
	var mission := GameState.mission
	if mission != null and mission.has_target:
		_blip(Vector2(mission.target.x, mission.target.z), _draw_target)
	_draw_north(c)
	_draw_player(c)


func _blip(world: Vector2, painter: Callable) -> void:
	var c := _overlay.size * 0.5
	var off := _map.transform * world - c
	var edge := off.length() > DISC - 14.0
	painter.call(c + (off.limit_length(DISC - 14.0) if edge else off), edge)


func _draw_target(at: Vector2, edge: bool) -> void:
	var pulse := 0.5 + 0.5 * sin(Time.get_ticks_msec() * 0.005)
	if not edge:
		_overlay.draw_circle(at, 13.0 + pulse * 7.0, Color(UiTokens.MARIGOLD, 0.8 - pulse * 0.6), false, 2.5, true)
	_overlay.draw_colored_polygon(AjrakBand.star(at, 14.0, 7.0, 4), UiTokens.INK)
	_overlay.draw_colored_polygon(AjrakBand.star(at, 11.0, 5.0, 4), UiTokens.MARIGOLD)


func _draw_waypoint(at: Vector2, _edge: bool) -> void:
	_overlay.draw_circle(at, 9.0, UiTokens.INK, true, -1.0, true)
	_overlay.draw_circle(at, 6.5, UiTokens.TURQUOISE, true, -1.0, true)


func _draw_north(c: Vector2) -> void:
	var up := Vector2(0, -1).rotated(_heading - PI)
	var at := c + up * (DISC - 15.0)
	var f := UiTokens.body_font("en", 800)
	_overlay.draw_circle(at, 13.0, UiTokens.INK, true, -1.0, true)
	var w := f.get_string_size("N", HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x
	_overlay.draw_string(f, at + Vector2(-w * 0.5, 7.0), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 19, UiTokens.BONE)


func _draw_player(c: Vector2) -> void:
	var a := _heading - GameState.player.yaw
	var shape := PackedVector2Array([Vector2(0, -15), Vector2(11, 11), Vector2(0, 5), Vector2(-11, 11)])
	var outer := PackedVector2Array()
	var inner := PackedVector2Array()
	for p in shape:
		outer.append(c + (p * 1.35).rotated(a))
		inner.append(c + p.rotated(a))
	_overlay.draw_colored_polygon(outer, UiTokens.INK)
	_overlay.draw_colored_polygon(inner, UiTokens.TURQUOISE)
