extends Node
## Autoload "WorldClock". Game time, weather and the town power supply. Runs
## only in PLAYING. One game minute lasts two real seconds.

const MINUTES_PER_DAY := 1440.0
const REAL_SECONDS_PER_MINUTE := 2.0
const START_DAY := 1
const START_MINUTES := 8.0 * 60.0
const NIGHT_START := 18.75
const NIGHT_END := 5.75
## A weather set by a mission or loaded from a save is kept this long.
const WEATHER_HOLD_MINUTES := 180.0
const RAIN_GRIP_LOSS := 0.3
const DUST_GRIP_LOSS := 0.08
## Weather -> [relative chance, shortest, longest] in game minutes.
const FORECAST := {
	Contracts.Weather.CLEAR: [0.55, 240.0, 600.0],
	Contracts.Weather.HAZE: [0.33, 180.0, 420.0],
	Contracts.Weather.DUST_STORM: [0.08, 40.0, 90.0],
	Contracts.Weather.RAIN: [0.04, 60.0, 150.0],
}

var day: int:
	get: return _day
var minutes: float:
	get: return _minutes
var weather: Contracts.Weather:
	get: return _weather

## Weather before the current one, for blending.
var previous_weather: Contracts.Weather:
	get: return _previous_weather
## 0 at the start of a weather change, 1 when it is complete.
var weather_blend: float:
	get: return _blend

## Set false to stop the random forecast.
var auto_weather := true
var time_scale := 1.0

var _day := START_DAY
var _minutes := START_MINUTES
var _weather := Contracts.Weather.CLEAR
var _previous_weather := Contracts.Weather.CLEAR
var _blend := 1.0
var _blend_seconds := 1.0
var _forecast_left := WEATHER_HOLD_MINUTES
var _outage := false
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	Events.world_reset.connect(_reset)
	SaveService.register(&"clock", self)
	_reset()


func _physics_process(delta: float) -> void:
	if not GameState.is_playing():
		return
	if _blend < 1.0:
		_blend = minf(1.0, _blend + delta / _blend_seconds)
		_update_grip()
	advance(delta * time_scale / REAL_SECONDS_PER_MINUTE)


## Moves time forward, rolling over midnight. Use this for sleeping.
func advance(game_minutes: float) -> void:
	if game_minutes <= 0.0:
		return
	var before := floori(_minutes)
	_minutes += game_minutes
	while _minutes >= MINUTES_PER_DAY:
		_minutes -= MINUTES_PER_DAY
		_day += 1
	if floori(_minutes) != before:
		_emit_minute()
	_update_forecast(game_minutes)


func hour() -> float:
	return _minutes / 60.0


func is_night() -> bool:
	return hour() >= NIGHT_START or hour() < NIGHT_END


## Sets the time on the current day.
func set_time(minutes_of_day: float) -> void:
	_minutes = fposmod(minutes_of_day, MINUTES_PER_DAY)
	_emit_minute()


func set_weather(w: Contracts.Weather, seconds: float = 20.0) -> void:
	_forecast_left = WEATHER_HOLD_MINUTES
	if w == _weather:
		return
	_previous_weather = _weather
	_weather = w
	_blend_seconds = maxf(seconds, 0.001)
	_blend = 0.0 if seconds > 0.0 else 1.0
	_update_grip()
	Events.weather_changed.emit(w)


func set_outage(on: bool) -> void:
	if on == _outage:
		return
	_outage = on
	Events.power_outage.emit(on)


func is_outage() -> bool:
	return _outage


func save_data() -> Dictionary:
	return {"day": _day, "minutes": _minutes, "weather": int(_weather), "outage": _outage}


func load_data(d: Dictionary) -> void:
	_day = maxi(START_DAY, int(d.get("day", START_DAY)))
	set_time(float(d.get("minutes", START_MINUTES)))
	set_weather(clampi(int(d.get("weather", 0)), 0, Contracts.Weather.size() - 1)
		as Contracts.Weather, 0.0)
	set_outage(bool(d.get("outage", false)))


func _reset() -> void:
	_day = START_DAY
	_rng.seed = hash("sakrand_weather")
	auto_weather = true
	time_scale = 1.0
	set_time(START_MINUTES)
	set_weather(Contracts.Weather.CLEAR, 0.0)
	set_outage(false)


func _emit_minute() -> void:
	Events.clock_minute.emit(_day, floori(_minutes / 60.0), floori(_minutes) % 60)


func _update_forecast(elapsed: float) -> void:
	if not auto_weather:
		return
	_forecast_left -= elapsed
	if _forecast_left > 0.0:
		return
	var weights := PackedFloat32Array()
	for entry: Array in FORECAST.values():
		weights.append(entry[0])
	var next: Contracts.Weather = FORECAST.keys()[_rng.rand_weighted(weights)]
	set_weather(next, 30.0)
	_forecast_left = _rng.randf_range(FORECAST[next][1], FORECAST[next][2])


func _update_grip() -> void:
	VehiclePhysics.weather_grip = 1.0 - lerpf(
		_grip_loss(_previous_weather), _grip_loss(_weather), _blend)


func _grip_loss(w: Contracts.Weather) -> float:
	match w:
		Contracts.Weather.RAIN:
			return RAIN_GRIP_LOSS
		Contracts.Weather.DUST_STORM:
			return DUST_GRIP_LOSS
	return 0.0
