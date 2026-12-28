class_name UiTokens
extends RefCounted
## Design tokens and the code-built Theme. The look comes from Sindhi ajrak
## (madder, indigo, bone) and hand-painted shop boards: flat enamel fields,
## notched corners, a bone keyline and marigold for the thing that matters now.

# --- Colour. Text pairs are checked at 4.5:1 or better by contrast_report(). ---
const INK := Color("0d1330")          ## deepest indigo, panel ground
const INDIGO := Color("18245a")       ## raised surface on INK
const INDIGO_LIFT := Color("2a3a80")  ## hover and track
const MADDER := Color("a11a2e")       ## selection, primary action
const MADDER_DEEP := Color("6c0f1f")
const BONE := Color("f5ebd6")         ## text and keylines
const BONE_DIM := Color("c3b9ab")     ## secondary text
const MARIGOLD := Color("f7b02a")     ## objective, focus, money
const PARROT := Color("62d08a")       ## success
const TURQUOISE := Color("4cc7c4")    ## player, water, information
const CORAL := Color("ff8b7a")        ## warning text on INK
const SHADOW := Color(0.02, 0.03, 0.09, 0.55)

# --- Spacing (4 px base) ---
const S1 := 4
const S2 := 8
const S3 := 12
const S4 := 16
const S5 := 24
const S6 := 32
const S7 := 48
const S8 := 72
const SAFE := 40        ## screen edge margin
const TARGET := 52      ## minimum height of a control

# --- Type at 1080p, before the user's text scale ---
const SIZE_DISPLAY := 104
const SIZE_TITLE := 58
const SIZE_HEADING := 34
const SIZE_BODY := 25
const SIZE_SMALL := 21

const FONT_DIR := "res://assets/fonts/"

static var _theme: Theme
static var _theme_key := ""
static var _fonts := {}


## Theme for the current language and text scale, cached until either changes.
static func theme(lang: String, scale: float) -> Theme:
	var key := "%s@%.2f" % [lang, scale]
	if _theme == null or key != _theme_key:
		_theme = _build(lang, scale)
		_theme_key = key
	return _theme


static func body_font(lang: String, weight: int = 450) -> Font:
	return _font("body", lang, weight)


static func display_font(lang: String) -> Font:
	return _font("display", lang, 700)


## Nastaliq is tall and slopes, so it is set smaller with its own leading.
static func size_for(lang: String, base: int, scale: float) -> int:
	var k := 1.0
	match lang:
		"ur": k = 0.8
		"sd": k = 0.96 if base < SIZE_TITLE else 0.8
	return roundi(base * k * scale)


static func _font(role: String, lang: String, weight: int) -> Font:
	var key := "%s/%s/%d" % [role, lang, weight]
	if _fonts.has(key):
		return _fonts[key]
	var file := "NotoSans.ttf"
	match lang:
		"ur": file = "NotoNastaliqUrdu.ttf"
		"sd": file = "NotoSansArabic.ttf"
		_: file = "Anton-Regular.ttf" if role == "display" else "NotoSans.ttf"
	var fv := FontVariation.new()
	fv.base_font = load(FONT_DIR + file)
	if file != "Anton-Regular.ttf":
		var w := clampi(weight, 400, 700) if lang == "ur" else weight
		fv.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): w}
	else:
		fv.spacing_glyph = 1
	if lang == "ur":
		fv.spacing_top = -10
		fv.spacing_bottom = -2
	fv.fallbacks = _fallbacks(file)
	_fonts[key] = fv
	return fv


static func _fallbacks(except: String) -> Array[Font]:
	var out: Array[Font] = []
	for f: String in ["NotoSans.ttf", "NotoSansArabic.ttf", "NotoNastaliqUrdu.ttf"]:
		if f != except:
			out.append(load(FONT_DIR + f))
	return out


# --- Style boxes -----------------------------------------------------------

static func board(fill: Color = INK, line: Color = BONE, pad: int = S5, notch: float = 14.0) -> PaintedBox:
	var b := PaintedBox.new()
	b.fill = fill
	b.line = line
	b.notch = notch
	_pad(b, pad, pad)
	return b


static func plain(fill: Color, pad_x: int = S4, pad_y: int = S2, notch: float = 8.0) -> PaintedBox:
	var b := PaintedBox.new()
	b.fill = fill
	b.line = Color.TRANSPARENT
	b.notch = notch
	_pad(b, pad_x, pad_y)
	return b


static func _pad(b: StyleBox, x: int, y: int) -> void:
	b.content_margin_left = x
	b.content_margin_right = x
	b.content_margin_top = y
	b.content_margin_bottom = y


static func _build(lang: String, scale: float) -> Theme:
	var t := Theme.new()
	t.default_font = body_font(lang)
	t.default_font_size = size_for(lang, SIZE_BODY, scale)
	_labels(t, lang, scale)
	_buttons(t, lang, scale)
	t.set_stylebox("panel", "PanelContainer", board())
	t.set_stylebox("panel", "Panel", board())
	t.set_type_variation("Quiet", "PanelContainer")
	t.set_stylebox("panel", "Quiet", plain(Color(INK, 0.82), S4, S3))
	_scroll(t)
	for c: String in ["VBoxContainer", "HBoxContainer"]:
		t.set_constant("separation", c, S3)
	return t


static func _labels(t: Theme, lang: String, scale: float) -> void:
	t.set_color("font_color", "Label", BONE)
	var kinds := {
		"Display": [SIZE_DISPLAY, true, BONE], "Title": [SIZE_TITLE, true, BONE],
		"Heading": [SIZE_HEADING, true, BONE], "Strong": [SIZE_BODY, false, BONE],
		"Small": [SIZE_SMALL, false, BONE_DIM], "Money": [SIZE_HEADING + 8, true, MARIGOLD],
	}
	for k: String in kinds:
		var spec: Array = kinds[k]
		t.set_type_variation(k, "Label")
		t.set_font("font", k, display_font(lang) if spec[1] else body_font(lang, 650 if k == "Strong" else 450))
		t.set_font_size("font_size", k, size_for(lang, spec[0], scale))
		t.set_color("font_color", k, spec[2])
		if lang != "ur":
			t.set_constant("line_spacing", k, 2)
	t.set_font_size("normal_font_size", "RichTextLabel", size_for(lang, SIZE_BODY, scale))
	t.set_color("default_color", "RichTextLabel", BONE)


static func _buttons(t: Theme, lang: String, scale: float) -> void:
	for c: String in ["font_color", "font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color"]:
		t.set_color(c, "Button", BONE)
	t.set_color("font_disabled_color", "Button", Color(BONE_DIM, 0.75))
	t.set_font("font", "Button", body_font(lang, 600))
	t.set_stylebox("normal", "Button", plain(INDIGO, S5, S2))
	t.set_stylebox("hover", "Button", plain(INDIGO_LIFT, S5, S2))
	t.set_stylebox("pressed", "Button", plain(MADDER_DEEP, S5, S2))
	t.set_stylebox("disabled", "Button", plain(Color(INDIGO, 0.45), S5, S2))
	t.set_stylebox("focus", "Button", _focus())
	t.set_type_variation("Primary", "Button")
	t.set_stylebox("normal", "Primary", plain(MADDER, S5, S2))
	t.set_stylebox("hover", "Primary", plain(MADDER.lightened(0.08), S5, S2))
	t.set_type_variation("MenuItem", "Button")
	t.set_font("font", "MenuItem", display_font(lang))
	t.set_font_size("font_size", "MenuItem", size_for(lang, 42, scale))
	for s: String in ["normal", "disabled"]:
		t.set_stylebox(s, "MenuItem", plain(Color.TRANSPARENT, S5, S1))
	t.set_stylebox("hover", "MenuItem", plain(Color(INDIGO, 0.85), S5, S1))
	t.set_stylebox("pressed", "MenuItem", plain(MADDER_DEEP, S5, S1))
	var f := plain(MADDER, S5, S1)
	f.line = MARIGOLD
	f.behind = true
	t.set_stylebox("focus", "MenuItem", f)
	t.set_type_variation("Tab", "Button")
	t.set_stylebox("normal", "Tab", plain(Color.TRANSPARENT, S4, S2))
	t.set_stylebox("pressed", "Tab", plain(MADDER, S4, S2))
	t.set_stylebox("hover_pressed", "Tab", plain(MADDER, S4, S2))


static func _focus() -> PaintedBox:
	var b := plain(Color.TRANSPARENT, S5, S2)
	b.line = MARIGOLD
	b.line_width = 4.0
	b.inset = -3.0
	return b


static func _scroll(t: Theme) -> void:
	for c: String in ["VScrollBar", "HScrollBar"]:
		var track := StyleBoxFlat.new()
		track.bg_color = Color(BONE, 0.1)
		track.content_margin_left = 5
		track.content_margin_right = 5
		var grab := StyleBoxFlat.new()
		grab.bg_color = BONE_DIM
		t.set_stylebox("scroll", c, track)
		t.set_stylebox("grabber", c, grab)
		t.set_stylebox("grabber_highlight", c, grab)
		t.set_stylebox("grabber_pressed", c, grab)


# --- Contrast --------------------------------------------------------------

static func contrast(a: Color, b: Color) -> float:
	var la := _luminance(a)
	var lb := _luminance(b)
	return (maxf(la, lb) + 0.05) / (minf(la, lb) + 0.05)


static func _luminance(c: Color) -> float:
	var l := c.srgb_to_linear()
	return 0.2126 * l.r + 0.7152 * l.g + 0.0722 * l.b


## Every text/ground pair in use, for tests: name -> ratio.
static func contrast_report() -> Dictionary:
	return {
		"bone/ink": contrast(BONE, INK), "bone/indigo": contrast(BONE, INDIGO),
		"bone/lift": contrast(BONE, INDIGO_LIFT), "bone/madder": contrast(BONE, MADDER),
		"dim/ink": contrast(BONE_DIM, INK), "dim/indigo": contrast(BONE_DIM, INDIGO),
		"marigold/ink": contrast(MARIGOLD, INK), "marigold/indigo": contrast(MARIGOLD, INDIGO),
		"parrot/ink": contrast(PARROT, INK), "coral/ink": contrast(CORAL, INK),
		"ink/marigold": contrast(INK, MARIGOLD), "ink/bone": contrast(INK, BONE),
		"turquoise/ink": contrast(TURQUOISE, INK),
	}
