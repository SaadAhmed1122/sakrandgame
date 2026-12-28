class_name DevCapture
extends Node
## Developer tool, active only with `-- --capture=<dir>`: starts a game, visits fixed viewpoints,
## saves screenshots and writes fps and draw statistics.

const VIEWS: Array[Array] = [ # name, data x, y, height, look-at x, y, height, hour, weather
	["bus_stop", -1530.0, 440.0, 2.6, -1512.0, 480.0, 2.5, 16.5, 0],
	["station_road", 84.0, 330.0, 2.0, 80.0, 220.0, 2.6, 11.0, 0],
	["bazaar_lane", -52.0, 205.0, 1.8, -53.0, 290.0, 2.4, 10.0, 0],
	["dargah", -1443.0, 1300.0, 6.0, -1443.0, 1380.0, 6.0, 17.2, 0],
	["station", 45.0, 440.0, 2.2, 40.0, 470.0, 3.0, 9.0, 0],
	["highway", -1640.0, 700.0, 3.0, -1700.0, 860.0, 2.5, 15.0, 1],
	["flyover", -2140.0, 1690.0, 10.0, -2270.0, 1905.0, 4.0, 8.5, 0],
	["sugar_mill", 1700.0, -2640.0, 5.0, 1775.0, -2480.0, 14.0, 16.0, 0],
	["fields", 900.0, 1100.0, 3.0, 1100.0, 1250.0, 1.0, 17.8, 0],
	["night_bazaar", -52.0, 205.0, 1.8, -53.0, 290.0, 2.4, 21.0, 0],
	["aerial_town", -350.0, -350.0, 170.0, 60.0, 260.0, 0.0, 10.0, 0],
	["dust_storm", 84.0, 330.0, 2.0, 80.0, 220.0, 2.6, 13.0, 2],
]

var _dir := ""
var _report: Array[Dictionary] = []


static func wanted() -> bool:
	return not _arg("capture").is_empty()


static func _arg(key: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return ""


func _ready() -> void:
	_dir = _arg("capture")
	DirAccess.make_dir_recursive_absolute(_dir)
	Events.request_new_game.emit(Contracts.Difficulty.NORMAL)
	while not GameState.is_playing():
		await get_tree().process_frame
	await _run()


func _run() -> void:
	var streamer := get_node("../World/WorldStreamer") as WorldStreamer
	var cam := Camera3D.new()
	cam.far = 6000.0
	cam.fov = 68.0
	add_child(cam)
	var only := _arg("only")
	for v in VIEWS:
		if not only.is_empty() and not String(v[0]) in only.split(","):
			continue
		WorldClock.set_time(v[7] * 60.0)
		WorldClock.set_weather(v[8] as Contracts.Weather, 0.1)
		cam.global_position = Contracts.to_world(v[1], v[2], v[3])
		cam.look_at(Contracts.to_world(v[4], v[5], v[6]))
		cam.make_current()
		cam.reset_physics_interpolation()
		streamer.set_focus(cam)
		await streamer.prime(cam.global_position)
		await _settle(90)
		_save(v[0])
		await _measure(v[0])
	var f := FileAccess.open(_dir + "/stats.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(_report, "\t"))
	f.close()
	get_tree().quit()


func _settle(frames: int) -> void:
	for i in frames:
		await get_tree().process_frame


func _save(id: String) -> void:
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [_dir, id])


func _measure(id: String) -> void:
	var start := Time.get_ticks_usec()
	var worst := 0.0
	var last := start
	for i in 120:
		await get_tree().process_frame
		var now := Time.get_ticks_usec()
		worst = maxf(worst, (now - last) / 1000.0)
		last = now
	_report.append({"view": id, "fps": snappedf(120.0 * 1e6 / (last - start), 0.1), "worst_ms": snappedf(worst, 0.1),
		"draw_calls": RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),
		"primitives": RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)})
	print(_report[-1])
