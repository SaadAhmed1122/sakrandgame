class_name VehicleTunings
extends RefCounted
## Default VehicleTuning for every Contracts.VEHICLE_IDS entry and the trolley.

const TROLLEY := &"trolley"

const _SPECS := {
	&"motorbike": {
		"mass": 190.0, "engine_force": 900.0, "power_knee": 0.3,
		"top_speed_kmh": 100.0, "reverse_kmh": 6.0, "gears": 4,
		"brake_decel": 7.0, "handbrake_decel": 4.0,
		"max_steer_deg": 38.0, "corner_accel": 6.5, "steer_speed": 3.2,
		"suspension_sag": 0.05, "suspension_bump": 0.1, "damping_ratio": 0.6,
		"grip": 1.5, "roll_influence": 0.0, "wheel_radius": 0.3,
		"com_height": 0.45, "anti_roll": 0.0, "upright": 11.0,
		"stabilisers": true, "max_lean_deg": 38.0,
	},
	&"rickshaw": {
		"mass": 520.0, "engine_force": 1700.0, "power_knee": 0.35,
		"top_speed_kmh": 55.0, "reverse_kmh": 10.0, "gears": 4,
		"brake_decel": 5.5, "handbrake_decel": 3.5,
		"max_steer_deg": 38.0, "corner_accel": 4.5, "steer_speed": 2.8,
		"suspension_sag": 0.06, "damping_ratio": 0.5,
		"grip": 1.2, "roll_influence": 0.2, "wheel_radius": 0.22,
		"com_height": 0.45, "anti_roll": 0.4, "upright": 6.0,
	},
	&"van": {
		"mass": 950.0, "engine_force": 3400.0, "power_knee": 0.3,
		"top_speed_kmh": 95.0, "reverse_kmh": 20.0, "gears": 4,
		"brake_decel": 6.5, "max_steer_deg": 36.0, "corner_accel": 5.5,
		"suspension_sag": 0.07, "grip": 1.3, "roll_influence": 0.2,
		"wheel_radius": 0.27, "com_height": 0.5, "anti_roll": 0.4, "upright": 2.0,
	},
	&"sedan": {
		"mass": 1250.0, "engine_force": 5800.0, "power_knee": 0.3,
		"top_speed_kmh": 150.0, "reverse_kmh": 30.0, "gears": 5,
		"brake_decel": 8.5, "max_steer_deg": 35.0, "corner_accel": 7.5,
		"suspension_sag": 0.07, "grip": 1.6, "roll_influence": 0.2,
		"wheel_radius": 0.31, "com_height": 0.42, "anti_roll": 0.35,
		"drive": VehicleTuning.Drive.FRONT,
	},
	&"truck": {
		"mass": 9000.0, "engine_force": 24000.0, "power_knee": 0.25,
		"top_speed_kmh": 85.0, "reverse_kmh": 14.0, "gears": 6,
		"brake_decel": 5.0, "handbrake_decel": 3.0, "max_steer_deg": 38.0,
		"corner_accel": 3.8, "steer_speed": 1.6, "suspension_sag": 0.09,
		"grip": 1.1, "roll_influence": 0.12, "wheel_radius": 0.5,
		"com_height": 0.95, "anti_roll": 0.5, "upright": 2.5,
	},
	&"tractor_trolley": {
		"mass": 2600.0, "engine_force": 15000.0, "power_knee": 0.45,
		"top_speed_kmh": 38.0, "reverse_kmh": 10.0, "gears": 4,
		"engine_braking": 1.2, "brake_decel": 4.5, "handbrake_decel": 3.0,
		"max_steer_deg": 45.0, "corner_accel": 4.0, "steer_speed": 1.8,
		"suspension_sag": 0.05, "suspension_bump": 0.1, "damping_ratio": 0.7,
		"grip": 1.6, "roll_influence": 0.15, "wheel_radius": 0.6,
		"com_height": 0.75, "anti_roll": 0.3, "upright": 2.5,
	},
	&"bus": {
		"mass": 11000.0, "engine_force": 30000.0, "power_knee": 0.25,
		"top_speed_kmh": 95.0, "reverse_kmh": 14.0, "gears": 6,
		"brake_decel": 5.0, "handbrake_decel": 3.0, "max_steer_deg": 42.0,
		"corner_accel": 3.8, "steer_speed": 1.6, "suspension_sag": 0.1,
		"grip": 1.1, "roll_influence": 0.12, "wheel_radius": 0.5,
		"com_height": 0.95, "anti_roll": 0.5, "upright": 2.5,
	},
	&"police_pickup": {
		"mass": 1850.0, "engine_force": 9000.0, "power_knee": 0.3,
		"top_speed_kmh": 150.0, "reverse_kmh": 30.0, "gears": 5,
		"brake_decel": 8.0, "max_steer_deg": 36.0, "corner_accel": 6.8,
		"suspension_sag": 0.09, "grip": 1.6, "roll_influence": 0.2,
		"wheel_radius": 0.38, "com_height": 0.55, "anti_roll": 0.4,
		"drive": VehicleTuning.Drive.ALL,
	},
	&"ambulance": {
		"mass": 2300.0, "engine_force": 9500.0, "power_knee": 0.3,
		"top_speed_kmh": 130.0, "reverse_kmh": 22.0, "gears": 5,
		"brake_decel": 7.5, "max_steer_deg": 36.0, "corner_accel": 6.0,
		"suspension_sag": 0.09, "grip": 1.45, "roll_influence": 0.15,
		"wheel_radius": 0.35, "com_height": 0.6, "anti_roll": 0.45, "upright": 1.5,
	},
	TROLLEY: {
		"mass": 2200.0, "drive": VehicleTuning.Drive.NONE, "engine_force": 0.0,
		"top_speed_kmh": 45.0, "engine_braking": 0.1, "brake_decel": 4.0,
		"handbrake_decel": 3.0, "suspension_sag": 0.05, "damping_ratio": 0.7,
		"grip": 1.5, "roll_influence": 0.1, "wheel_radius": 0.45,
		"com_height": 0.8, "com_forward": 0.2, "anti_roll": 0.3, "upright": 2.5,
	},
}

static var _cache: Dictionary[StringName, VehicleTuning] = {}


## Shared instance: duplicate() it before changing values.
static func get_for(id: StringName) -> VehicleTuning:
	if _cache.has(id):
		return _cache[id]
	if not _SPECS.has(id):
		push_error("VehicleTunings: no tuning for '%s'; using the sedan" % id)
		return get_for(&"sedan")
	var tuning := VehicleTuning.new()
	tuning.resource_name = id
	for field: String in _SPECS[id]:
		assert(field in tuning, "Unknown tuning field " + field)
		tuning.set(field, _SPECS[id][field])
	_cache[id] = tuning
	return tuning
