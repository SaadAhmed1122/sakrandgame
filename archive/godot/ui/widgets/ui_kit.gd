class_name UiKit
extends RefCounted
## Small constructors that keep screen code short and consistent.


static func label(text: String, variation: StringName = &"", wrap: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	l.theme_type_variation = variation
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


static func tint(l: Label, color: Color) -> Label:
	l.add_theme_color_override("font_color", color)
	return l


## Text that must stay readable straight on the game picture.
static func outlined(l: Label, width: int = 8) -> Label:
	l.add_theme_color_override("font_outline_color", Color(UiTokens.INK, 0.9))
	l.add_theme_constant_override("outline_size", width)
	return l


static func button(text: String, variation: StringName, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	b.custom_minimum_size.y = UiTokens.TARGET
	b.pressed.connect(func() -> void:
		AudioDirector.play_ui(&"select")
		action.call())
	b.focus_entered.connect(func() -> void: AudioDirector.play_ui(&"focus"))
	b.mouse_entered.connect(func() -> void:
		if not b.disabled and b.focus_mode != Control.FOCUS_NONE:
			b.grab_focus())
	return b


static func vbox(gap: int = UiTokens.S3) -> VBoxContainer:
	var b := VBoxContainer.new()
	b.add_theme_constant_override("separation", gap)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b


static func hbox(gap: int = UiTokens.S3) -> HBoxContainer:
	var b := HBoxContainer.new()
	b.add_theme_constant_override("separation", gap)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b


static func gap(height: int) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, height)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func filler() -> Control:
	var c := Control.new()
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func panel(box: StyleBox = null) -> PanelContainer:
	var p := PanelContainer.new()
	if box != null:
		p.add_theme_stylebox_override("panel", box)
	return p


static func scroll(content: Control) -> ScrollContainer:
	var s := ScrollContainer.new()
	s.follow_focus = true
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	s.size_flags_vertical = Control.SIZE_EXPAND_FILL
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.add_child(content)
	return s


static func clear(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()


static func full_rect(c: Control) -> Control:
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	return c


## Applies language direction and theme to the root of a screen or the HUD.
static func dress(root: Control) -> void:
	root.theme = I18n.theme()
	root.layout_direction = Control.LAYOUT_DIRECTION_RTL if I18n.is_rtl() else Control.LAYOUT_DIRECTION_LTR


## Speed in the player's unit and its label.
static func speed(kmh: float) -> int:
	return roundi(absf(kmh) * (0.621371 if Settings.get_value(&"units") == "imperial" else 1.0))


static func speed_unit() -> String:
	return I18n.t("set.unit_mph") if Settings.get_value(&"units") == "imperial" else I18n.t("fmt.kmh")


static func distance(metres: float) -> String:
	if metres < 1000.0:
		return I18n.t("fmt.metres", {"n": roundi(metres / 10.0) * 10})
	return I18n.t("fmt.km", {"n": "%.1f" % (metres / 1000.0)})


static func clock_text(seconds: float) -> String:
	var s := maxi(0, ceili(seconds))
	return "%d:%02d" % [s / 60, s % 60]
