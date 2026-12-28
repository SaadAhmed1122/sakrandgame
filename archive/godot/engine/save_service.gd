extends Node
## Autoload "SaveService". Versioned JSON slots with atomic writes, a backup of
## the previous good save and recovery from corrupt files. Slot 0 is autosave.

const VERSION := 1
const DIR := "user://saves"
const SLOT_COUNT := 4
const AUTOSAVE := 0

## StringName -> provider with save_data() and load_data().
var _providers: Dictionary[StringName, Object] = {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Events.request_save.connect(_on_request_save)


## provider implements save_data() -> Dictionary and load_data(d: Dictionary).
## Registering a key again replaces the provider (the World is rebuilt on load).
func register(key: StringName, provider: Object) -> void:
	if provider == null or not provider.has_method(&"save_data") \
			or not provider.has_method(&"load_data"):
		push_error("SaveService: provider '%s' needs save_data() and load_data()" % key)
		return
	_providers[key] = provider


func unregister(key: StringName) -> void:
	_providers.erase(key)


func save(slot: int) -> bool:
	if not _valid(slot):
		return _fail(slot, "invalid slot")
	var data := {}
	for key in _live_keys():
		var part: Variant = _providers[key].call(&"save_data")
		if part is not Dictionary:
			return _fail(slot, "provider '%s' returned no dictionary" % key)
		data[String(key)] = part
	var saved_at := int(Time.get_unix_time_from_system())
	var document := {
		"version": VERSION,
		"info": _make_info(data, saved_at),
		# from_native keeps ints, vectors and StringNames intact through JSON.
		"data": JSON.from_native(data),
	}
	var reason := _write_atomic(slot, JSON.stringify(document, "\t"))
	if not reason.is_empty():
		return _fail(slot, reason)
	Events.game_saved.emit(slot)
	return true


## Applies the slot to every registered provider. A corrupt file is set aside
## as slot_N.corrupt.json and the previous good save is used when there is one.
func load_slot(slot: int) -> bool:
	if not _valid(slot):
		push_error("SaveService: invalid slot %d" % slot)
		return false
	var document := _read_with_recovery(slot)
	if document.is_empty():
		return false
	var data: Dictionary = JSON.to_native(document.data)
	for key in _live_keys():
		if data.has(String(key)):
			_providers[key].call(&"load_data", data[String(key)])
	Events.game_loaded.emit(slot)
	return true


func has_slot(slot: int) -> bool:
	return _valid(slot) and (FileAccess.file_exists(_path(slot))
		or FileAccess.file_exists(_path(slot, "bak")))


## {day, chapter, money, saved_at}, or {} when the slot is empty or unreadable.
func slot_info(slot: int) -> Dictionary:
	if not has_slot(slot):
		return {}
	for path: String in [_path(slot), _path(slot, "bak")]:
		var document := _parse(path)
		if not document.is_empty():
			var info: Dictionary = document.info
			return {
				"day": int(info.get("day", 1)),
				"chapter": int(info.get("chapter", 1)),
				"money": int(info.get("money", 0)),
				"saved_at": int(info.get("saved_at", 0)),
			}
	return {}


func delete_slot(slot: int) -> void:
	if not _valid(slot):
		push_error("SaveService: invalid slot %d" % slot)
		return
	for suffix: String in ["", "bak", "tmp", "corrupt"]:
		var path := _path(slot, suffix)
		if FileAccess.file_exists(path):
			var err := DirAccess.remove_absolute(path)
			if err != OK:
				push_error("SaveService: cannot delete %s (%s)" % [path, error_string(err)])


func _on_request_save(slot: int) -> void:
	if GameState.state not in [Contracts.State.PLAYING, Contracts.State.PAUSED]:
		_fail(slot, "no game in progress")
		return
	save(slot)


func _valid(slot: int) -> bool:
	return slot >= 0 and slot < SLOT_COUNT


func _path(slot: int, suffix: String = "") -> String:
	var middle := "" if suffix.is_empty() else "." + suffix
	return "%s/slot_%d%s.json" % [DIR, slot, middle]


func _fail(slot: int, reason: String) -> bool:
	push_error("SaveService: slot %d not saved: %s" % [slot, reason])
	Events.save_failed.emit(slot, reason)
	return false


## Drops providers whose object was freed with the World.
func _live_keys() -> Array[StringName]:
	var live: Array[StringName] = []
	for key: StringName in _providers.keys():
		if is_instance_valid(_providers[key]):
			live.append(key)
		else:
			_providers.erase(key)
	return live


## The engine does not know who owns these numbers, so any provider that puts a
## top-level "day", "chapter" or "money" in its data supplies the slot summary.
func _make_info(data: Dictionary, saved_at: int) -> Dictionary:
	var info := {"day": 1, "chapter": 1, "money": GameState.money, "saved_at": saved_at}
	for part: Dictionary in data.values():
		for field: String in ["day", "chapter", "money"]:
			if part.has(field) and (part[field] is int or part[field] is float):
				info[field] = int(part[field])
	return info


## Returns "" on success, or the reason. The live file is replaced only after
## the new one is on disk and parses.
func _write_atomic(slot: int, text: String) -> String:
	var err := DirAccess.make_dir_recursive_absolute(DIR)
	if err != OK:
		return "cannot create save folder (%s)" % error_string(err)
	var temp := _path(slot, "tmp")
	var file := FileAccess.open(temp, FileAccess.WRITE)
	if file == null:
		return "cannot open file (%s)" % error_string(FileAccess.get_open_error())
	var written := file.store_string(text)
	file.flush()
	file.close()
	if not written or _parse(temp).is_empty():
		return "write verification failed"
	var target := _path(slot)
	if FileAccess.file_exists(target) and not _parse(target).is_empty():
		err = DirAccess.rename_absolute(target, _path(slot, "bak"))
		if err != OK:
			return "cannot keep backup (%s)" % error_string(err)
	err = DirAccess.rename_absolute(temp, target)
	return "" if err == OK else "cannot replace save (%s)" % error_string(err)


func _read_with_recovery(slot: int) -> Dictionary:
	var path := _path(slot)
	if FileAccess.file_exists(path):
		var document := _parse(path)
		if not document.is_empty():
			return _migrate(document)
		push_warning("SaveService: slot %d is corrupt; trying the backup" % slot)
		var err := DirAccess.rename_absolute(path, _path(slot, "corrupt"))
		if err != OK:
			push_error("SaveService: cannot set aside %s (%s)" % [path, error_string(err)])
	var backup := _parse(_path(slot, "bak"))
	if backup.is_empty():
		push_warning("SaveService: slot %d has no usable save" % slot)
		return {}
	return _migrate(backup)


## Returns {} unless the file is a structurally valid save.
func _parse(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var parser := JSON.new()
	if parser.parse(FileAccess.get_file_as_string(path)) != OK:
		return {}
	var document: Variant = parser.data
	if document is not Dictionary or document.get("version") is not float:
		return {}
	if document.get("info") is not Dictionary or document.get("data") is not Dictionary:
		return {}
	return document if JSON.to_native(document.data) is Dictionary else {}


## Upgrades old documents one version at a time. A save from a newer build is
## refused, and stays untouched on disk.
func _migrate(document: Dictionary) -> Dictionary:
	var version := int(document.version)
	if version > VERSION:
		push_error("SaveService: save version %d is newer than this game (%d)" % [
			version, VERSION])
		return {}
	return document
