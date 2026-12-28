class_name PaintedBox
extends StyleBox
## A shop-board panel: flat enamel fill, notched corners and an inner keyline.

var fill := Color.BLACK
var line := Color.TRANSPARENT
var line_width := 2.0
var notch := 14.0
var inset := 6.0       ## keyline distance from the edge; negative draws outside
var behind := false    ## unused by drawing, marks focus boxes that carry a fill


func _draw(ci: RID, rect: Rect2) -> void:
	if rect.size.x < 2.0 or rect.size.y < 2.0:
		return
	if fill.a > 0.0:
		var pts := _outline(rect, notch)
		RenderingServer.canvas_item_add_polygon(ci, pts, PackedColorArray([fill]))
	if line.a > 0.0:
		var ring := _outline(rect.grow(-inset), maxf(notch - inset * 0.4, 3.0))
		ring.append(ring[0])
		ring.append(ring[1])
		RenderingServer.canvas_item_add_polyline(ci, ring, PackedColorArray([line]), line_width, true)


static func _outline(r: Rect2, n: float) -> PackedVector2Array:
	n = minf(n, minf(r.size.x, r.size.y) * 0.45)
	var a := r.position
	var b := r.end
	return PackedVector2Array([
		Vector2(a.x + n, a.y), Vector2(b.x - n, a.y), Vector2(b.x, a.y + n), Vector2(b.x, b.y - n),
		Vector2(b.x - n, b.y), Vector2(a.x + n, b.y), Vector2(a.x, b.y - n), Vector2(a.x, a.y + n)])
