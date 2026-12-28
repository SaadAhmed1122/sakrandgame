extends Node
## Autoload "I18n". UI strings by key for en, ur and sd, with English fallback.

const LANGUAGES: Array[String] = ["en", "ur", "sd"]

var _tables := {}
var _lang := "en"
var _warned := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_load_tables()
	_set_language(str(Settings.get_value(&"language")))
	Settings.changed.connect(_on_setting)


## UI string by key. "{name}" placeholders are filled from args.
func t(key: String, args: Dictionary = {}) -> String:
	var table: Dictionary = _tables.get(_lang, {})
	var text: String = table.get(key, "")
	if text.is_empty():
		text = _tables.get("en", {}).get(key, "")
	if text.is_empty():
		if not _warned.has(key):
			_warned[key] = true
			push_warning("I18n: no string for '%s'" % key)
		text = key.get_slice(".", key.get_slice_count(".") - 1).capitalize()
	return text.format(args) if not args.is_empty() else text


func has(key: String) -> bool:
	return _tables.get("en", {}).has(key)


## Content strings carried in data files as {"en", "ur", "sd"}.
func pick(d: Dictionary) -> String:
	var text := str(d.get(_lang, ""))
	return text if not text.is_empty() else str(d.get("en", ""))


func is_rtl() -> bool:
	return _lang != "en"


func language() -> String:
	return _lang


func font() -> Font:
	return UiTokens.body_font(_lang)


func theme() -> Theme:
	return UiTokens.theme(_lang, text_scale())


func text_scale() -> float:
	return clampf(float(Settings.get_value(&"text_scale")), 0.8, 1.5)


func money(amount: int) -> String:
	return t("fmt.money", {"n": grouped(amount)})


## 12345 -> "12,345"
func grouped(n: int) -> String:
	var s := str(absi(n))
	var out := ""
	while s.length() > 3:
		out = "," + s.right(3) + out
		s = s.left(-3)
	return ("-" if n < 0 else "") + s + out


func place_name(place: Dictionary) -> String:
	if _lang != "en":
		var local := str(place.get("name_" + _lang, ""))
		if not local.is_empty():
			return local
	return str(place.get("name", ""))


func _on_setting(key: StringName, value: Variant) -> void:
	if key == &"language":
		_set_language(str(value))


func _set_language(lang: String) -> void:
	if lang not in LANGUAGES:
		push_error("I18n: unsupported language '%s', using en" % lang)
		lang = "en"
	_lang = lang
	TranslationServer.set_locale(lang)


func _load_tables() -> void:
	var text := FileAccess.get_file_as_string(Contracts.UI_STRINGS_JSON)
	var parsed: Variant = JSON.parse_string(text)
	if parsed is Dictionary:
		_tables = parsed
	else:
		push_error("I18n: cannot read %s" % Contracts.UI_STRINGS_JSON)
