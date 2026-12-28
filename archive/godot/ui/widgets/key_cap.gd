class_name KeyCap
extends Control
## The key or pad button for an action, following the last used device.

var action: StringName
var _text := ""


func _init(for_action: StringName = &"") -> void:
	action = for_action
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size_flags_vertical = Control.SIZE_SHRINK_CENTER


func _ready() -> void:
	refresh()


func _process(_delta: float) -> void:
	if is_visible_in_tree() and InputService.hint(action) != _text:
		refresh()


func refresh() -> void:
	_text = InputService.hint(action)
	var f := UiTokens.body_font("en", 700)
	var px := roundi(23 * I18n.text_scale())
	var w := f.get_string_size(_text, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
	var h := px * 1.7
	custom_minimum_size = Vector2(maxf(h, w + px * 0.9), h)
	queue_redraw()


func _draw() -> void:
	var f := UiTokens.body_font("en", 700)
	var px := roundi(23 * I18n.text_scale())
	var box := UiTokens.plain(UiTokens.BONE, 0, 0, 6.0)
	draw_style_box(box, Rect2(Vector2.ZERO, size))
	var w := f.get_string_size(_text, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
	var base := (size.y + f.get_ascent(px) - f.get_descent(px)) * 0.5
	draw_string(f, Vector2((size.x - w) * 0.5, base), _text, HORIZONTAL_ALIGNMENT_LEFT, -1, px, UiTokens.INK)
