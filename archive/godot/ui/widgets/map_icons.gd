class_name MapIcons
extends RefCounted
## Drawn pictograms for places and HUD, one stroke weight, no glyph fonts.

const KIND_COLOR := {
	"mission": Color("f7b02a"), "landmark": Color("4cc7c4"), "bazaar": Color("ff9e6b"),
	"fuel": Color("ff8b7a"), "service": Color("8fb6ff"), "industry": Color("b9c46a"),
}
## city.json kind -> legend group
const GROUP_OF := {
	"landmark": "landmark", "mosque": "landmark", "scenic": "landmark", "gate": "landmark", "chowk": "landmark",
	"bazaar": "bazaar", "shop": "bazaar", "market": "bazaar", "food": "bazaar",
	"fuel": "fuel", "garage": "fuel",
	"hospital": "service", "police": "service", "campus": "service", "bus": "service", "home": "service", "sport": "service",
	"industry": "industry", "field": "industry", "village": "industry",
}


static func group_of(kind: String) -> String:
	return GROUP_OF.get(kind, "landmark")


## A coloured disc with the pictogram in ink on top.
static func badge(ci: CanvasItem, at: Vector2, r: float, kind: String) -> void:
	var group := "mission" if kind == "mission" else group_of(kind)
	ci.draw_circle(at, r + 2.0, UiTokens.INK, true, -1.0, true)
	ci.draw_circle(at, r, KIND_COLOR[group], true, -1.0, true)
	glyph(ci, at, r * 0.62, kind, UiTokens.INK)


static func glyph(ci: CanvasItem, c: Vector2, s: float, kind: String, col: Color) -> void:
	var w := maxf(1.6, s * 0.24)
	match kind:
		"mission": ci.draw_colored_polygon(AjrakBand.star(c, s * 1.15, s * 0.55, 8), col)
		"landmark", "gate": _dome(ci, c, s, col)
		"mosque": _minaret(ci, c, s, col)
		"bazaar", "shop", "market": _awning(ci, c, s, col, w)
		"food": _cup(ci, c, s, col, w)
		"fuel": _pump(ci, c, s, col, w)
		"garage": _spanner(ci, c, s, col, w)
		"hospital":
			ci.draw_rect(Rect2(c - Vector2(s * 0.28, s * 0.9), Vector2(s * 0.56, s * 1.8)), col)
			ci.draw_rect(Rect2(c - Vector2(s * 0.9, s * 0.28), Vector2(s * 1.8, s * 0.56)), col)
		"police": ci.draw_colored_polygon(_pts(c, s, [-0.8, -0.8, 0.0, -1.0, 0.8, -0.8, 0.7, 0.3, 0.0, 1.0, -0.7, 0.3]), col)
		"campus":
			ci.draw_colored_polygon(_pts(c, s, [-1.1, -0.2, 0.0, -0.75, 1.1, -0.2, 0.0, 0.35]), col)
			ci.draw_polyline(_pts(c, s, [-0.55, 0.25, -0.55, 0.65, 0.0, 0.9, 0.55, 0.65, 0.55, 0.25]), col, w)
		"bus": _bus(ci, c, s, col)
		"home": ci.draw_colored_polygon(_pts(c, s, [-1.0, 0.0, 0.0, -0.95, 1.0, 0.0, 0.7, 0.0, 0.7, 0.85, -0.7, 0.85, -0.7, 0.0]), col)
		"sport":
			ci.draw_line(c + Vector2(-0.7, 0.8) * s, c + Vector2(0.3, -0.5) * s, col, w * 2.0)
			ci.draw_circle(c + Vector2(0.65, 0.55) * s, s * 0.3, col)
		"industry": ci.draw_colored_polygon(_pts(c, s, [-1.0, 0.85, -1.0, -0.1, -0.35, -0.5, -0.35, -0.1, 0.3, -0.5, 0.3, -1.0, 0.75, -1.0, 0.95, 0.85]), col)
		"field", "village": _plant(ci, c, s, col, w)
		_: ci.draw_circle(c, s * 0.5, col, true, -1.0, true)


static func _pts(c: Vector2, s: float, xy: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for i in range(0, xy.size(), 2):
		out.append(c + Vector2(xy[i], xy[i + 1]) * s)
	return out


static func _dome(ci: CanvasItem, c: Vector2, s: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 13:
		pts.append(c + Vector2(cos(PI + PI * i / 12.0) * 0.72, sin(PI + PI * i / 12.0) * 0.8) * s)
	ci.draw_colored_polygon(pts, col)
	ci.draw_rect(Rect2(c + Vector2(-0.95, 0.12) * s, Vector2(1.9, 0.75) * s), col)
	ci.draw_line(c + Vector2(0, -0.7) * s, c + Vector2(0, -1.15) * s, col, s * 0.18)


static func _minaret(ci: CanvasItem, c: Vector2, s: float, col: Color) -> void:
	_dome(ci, c + Vector2(-0.2, 0.15) * s, s * 0.8, col)
	ci.draw_rect(Rect2(c + Vector2(0.65, -0.75) * s, Vector2(0.3, 1.6) * s), col)
	ci.draw_colored_polygon(_pts(c, s, [0.55, -0.75, 0.8, -1.2, 1.05, -0.75]), col)


static func _awning(ci: CanvasItem, c: Vector2, s: float, col: Color, w: float) -> void:
	ci.draw_colored_polygon(_pts(c, s, [-0.7, -0.85, 0.7, -0.85, 1.0, -0.1, -1.0, -0.1]), col)
	ci.draw_polyline(_pts(c, s, [-0.75, 0.0, -0.75, 0.85, 0.75, 0.85, 0.75, 0.0]), col, w)


static func _cup(ci: CanvasItem, c: Vector2, s: float, col: Color, w: float) -> void:
	ci.draw_colored_polygon(_pts(c, s, [-0.8, -0.4, 0.5, -0.4, 0.3, 0.8, -0.6, 0.8]), col)
	ci.draw_arc(c + Vector2(0.55, 0.05) * s, s * 0.32, -PI / 2, PI / 2, 10, col, w)
	ci.draw_line(c + Vector2(-0.15, -0.6) * s, c + Vector2(-0.15, -1.0) * s, col, w)


static func _pump(ci: CanvasItem, c: Vector2, s: float, col: Color, w: float) -> void:
	ci.draw_rect(Rect2(c + Vector2(-0.75, -0.9) * s, Vector2(1.0, 1.8) * s), col)
	ci.draw_polyline(_pts(c, s, [0.3, -0.2, 0.6, -0.2, 0.6, 0.6, 0.9, 0.6, 0.9, -0.5, 0.6, -0.8]), col, w)


static func _spanner(ci: CanvasItem, c: Vector2, s: float, col: Color, w: float) -> void:
	ci.draw_line(c + Vector2(-0.75, 0.75) * s, c + Vector2(0.3, -0.3) * s, col, w * 1.6)
	ci.draw_arc(c + Vector2(0.5, -0.5) * s, s * 0.42, PI * 0.0, PI * 1.5, 14, col, w * 1.4)


static func _bus(ci: CanvasItem, c: Vector2, s: float, col: Color) -> void:
	ci.draw_rect(Rect2(c + Vector2(-1.0, -0.7) * s, Vector2(2.0, 1.15) * s), col)
	for x: float in [-0.55, 0.55]:
		ci.draw_circle(c + Vector2(x, 0.55) * s, s * 0.28, col)


static func _plant(ci: CanvasItem, c: Vector2, s: float, col: Color, w: float) -> void:
	ci.draw_line(c + Vector2(0, 0.95) * s, c + Vector2(0, -0.9) * s, col, w)
	for y: float in [-0.35, 0.25]:
		ci.draw_line(c + Vector2(0, y + 0.3) * s, c + Vector2(-0.7, y - 0.15) * s, col, w)
		ci.draw_line(c + Vector2(0, y + 0.3) * s, c + Vector2(0.7, y - 0.15) * s, col, w)
