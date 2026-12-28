class_name Meter
extends Control
## Segmented bar with an icon. Segments make the level readable without colour.

var icon := ""
var color := UiTokens.BONE
var segments := 10
var value := 1.0:
	set(v):
		v = clampf(v, 0.0, 1.0)
		if roundi(v * 100) != roundi(value * 100):
			value = v
			queue_redraw()


func _init(icon_kind: String = "", tint: Color = UiTokens.BONE, width: float = 210.0) -> void:
	icon = icon_kind
	color = tint
	custom_minimum_size = Vector2(width, 28)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _draw() -> void:
	var rtl := is_layout_rtl()
	var icon_x := size.x - 14.0 if rtl else 14.0
	_icon(Vector2(icon_x, size.y * 0.5))
	var x0 := 0.0 if rtl else 36.0
	var w := (size.x - 36.0) / segments
	var low := value <= 0.25
	for i in segments:
		var slot := segments - 1 - i if rtl else i
		var r := Rect2(x0 + slot * w, size.y * 0.5 - 7.0, w - 3.0, 14.0)
		draw_rect(r, Color(UiTokens.BONE, 0.2))
		var part := clampf(value * segments - i, 0.0, 1.0)
		if part > 0.0:
			var fill := r
			fill.size.x *= part
			if rtl:
				fill.position.x = r.end.x - fill.size.x
			draw_rect(fill, UiTokens.CORAL if low else color)


func _icon(c: Vector2) -> void:
	match icon:
		"fuel": MapIcons.glyph(self, c, 11.0, "fuel", color)
		"body": MapIcons.glyph(self, c, 11.0, "garage", color)
		"food": MapIcons.glyph(self, c, 11.0, "food", color)
		"health": MapIcons.glyph(self, c, 10.0, "hospital", color)
		"stamina":
			draw_polyline(PackedVector2Array([c + Vector2(3, -11), c + Vector2(-5, 2), c + Vector2(4, 0), c + Vector2(-3, 11)]), color, 3.0, true)
