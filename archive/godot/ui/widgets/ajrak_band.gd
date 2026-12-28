class_name AjrakBand
extends Control
## Block-printed border strip: star medallions between dotted guard lines.
## Drawn once per resize, so it costs nothing per frame.

@export var ground := UiTokens.MADDER
@export var medallion := UiTokens.INK
@export var vertical := false
@export var band := 40.0


func _init(size_px: float = 40.0, is_vertical: bool = false) -> void:
	band = size_px
	vertical = is_vertical
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(band, 0) if vertical else Vector2(0, band)


func _draw() -> void:
	var length := size.y if vertical else size.x
	if vertical:
		draw_set_transform(Vector2(size.x, 0), PI / 2.0, Vector2.ONE)
	draw_rect(Rect2(0, 0, length, band), ground)
	for y: float in [band * 0.07, band * 0.93]:
		draw_line(Vector2(0, y), Vector2(length, y), UiTokens.BONE, maxf(1.5, band * 0.045))
	var count := maxi(1, roundi(length / (band * 1.1)))
	var step := length / count
	for i in count:
		var c := Vector2((i + 0.5) * step, band * 0.5)
		_medallion(c, band * 0.31)
		if i > 0:
			_spacer(Vector2(i * step, band * 0.5), band * 0.1)


func _medallion(c: Vector2, r: float) -> void:
	draw_circle(c, r, UiTokens.BONE, true, -1.0, true)
	draw_circle(c, r * 0.88, medallion, true, -1.0, true)
	draw_colored_polygon(star(c, r * 0.72, r * 0.36, 8), UiTokens.BONE)
	draw_circle(c, r * 0.3, ground, true, -1.0, true)


func _spacer(c: Vector2, r: float) -> void:
	draw_colored_polygon(PackedVector2Array([c + Vector2(0, -r), c + Vector2(r, 0), c + Vector2(0, r), c + Vector2(-r, 0)]), UiTokens.BONE)
	for s: float in [-1.0, 1.0]:
		draw_circle(c + Vector2(0, s * r * 2.3), r * 0.4, UiTokens.BONE)


static func star(c: Vector2, outer: float, inner: float, points: int, turn: float = 0.0) -> PackedVector2Array:
	var out := PackedVector2Array()
	for i in points * 2:
		var a := turn - PI / 2.0 + PI * i / points
		out.append(c + Vector2.from_angle(a) * (outer if i % 2 == 0 else inner))
	return out
