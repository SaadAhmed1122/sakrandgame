class_name VehiclePhysics
extends VehicleBody3D
## Reusable driving base. Forward is +Z and left is +X. Call setup() with a
## model that follows the asset contract, then set_inputs() every tick.
##
## All per-tick work runs from _notification(), which Godot delivers to every
## script level. A subclass may define _ready() or _physics_process() without
## calling super().

## A contact changed the speed by at least tuning.impact_speed. impulse is in
## N s, position is in world space, other may be null.
signal impacted(position: Vector3, impulse: float, speed_change: float, other: Object)
signal flipped ## On its side or roof and stopped for FLIP_SECONDS.
signal gear_changed(gear: int)

const FLIP_SECONDS := 2.5
const FLIP_UP := 0.4
const IMPACT_COOLDOWN := 0.12
const REVERSE_DELAY := 0.25
const STOP_SPEED := 0.6
const TOP_SPEED_MARGIN := 1.04
## Body metadata &"surface" -> grip. Untagged ground counts as asphalt.
const SURFACE_GRIP := {
	&"asphalt": 1.0, &"concrete": 1.0, &"brick": 0.92, &"dirt": 0.75,
	&"field": 0.6, &"grass": 0.65, &"water": 0.5,
}

## Set by WorldClock: 1 is dry, lower in rain.
static var weather_grip := 1.0

var tuning: VehicleTuning
var model: Node3D
var engine_on := true
## 0..1, lowered by damage. Scales pull and top speed.
var power_scale := 1.0
## Holding the brake at a standstill selects reverse. Turn off for AI drivers.
var auto_reverse := true
var auto_recover := false
## Lateral grip multiplier for effects such as an oil patch.
var grip_scale := 1.0
var trailer: VehiclePhysics
var towed := false

## -1 is reverse, 1.. are forward gears.
var gear: int:
	get: return _gear
var rpm_ratio: float:
	get: return _rpm
var steer_angle: float: ## Radians, positive to the left.
	get: return _steer_angle
var surface: StringName:
	get: return _surface

var _wheels: Array[VehicleWheelRig] = []
var _axles: Array[PackedInt32Array] = []
var _real_count := 0
var _driven_count := 0
var _rear_count := 0
var _handlebar: Node3D
var _handlebar_rest := Transform3D.IDENTITY
var _throttle := 0.0
var _brake := 0.0
var _steer := 0.0
var _handbrake := false
var _reversing := false
var _reverse_wait := 0.0
var _steer_angle := 0.0
var _wheelbase := 2.5
var _gear := 1
var _rpm := 0.0
var _lean := 0.0
var _surface: StringName = &"asphalt"
var _contacts := 0
var _flip_time := 0.0
var _impact_wait := 0.0
var _last_velocity := Vector3.ZERO


## Builds wheels and collision from model, which becomes a child. Returns false
## and reports when the model has no wheels.
func setup(new_model: Node3D, new_tuning: VehicleTuning) -> bool:
	if new_model == null or new_tuning == null or not _wheels.is_empty():
		push_error("VehiclePhysics: setup needs a model and a tuning, and runs once")
		return false
	model = new_model
	tuning = new_tuning
	if model.get_parent() == null:
		add_child(model)
	mass = tuning.mass
	if VehicleRigBuilder.adopt_collision(self, model) == 0 \
			and find_children("*", "CollisionShape3D", false, false).is_empty():
		push_error("VehiclePhysics: '%s' has no collision shapes" % model.name)
	_wheels = VehicleRigBuilder.build_wheels(self, model, tuning)
	if _wheels.is_empty():
		push_error("VehiclePhysics: '%s' has no Wheel_* nodes" % model.name)
		return false
	_index_wheels()
	_configure_body()
	_handlebar = model.find_child("Handlebar", true, false) as Node3D
	if _handlebar != null:
		_handlebar_rest = _handlebar.transform
	return true


## throttle and brake 0..1, steer -1 left..1 right.
func set_inputs(throttle: float, brake_pedal: float, steer: float, handbrake: bool) -> void:
	_throttle = clampf(throttle, 0.0, 1.0)
	_brake = clampf(brake_pedal, 0.0, 1.0)
	_steer = clampf(steer, -1.0, 1.0)
	_handbrake = handbrake
	if _throttle > 0.0 or _brake > 0.0:
		sleeping = false


func speed_kmh() -> float:
	return linear_velocity.length() * 3.6


## Signed speed along the vehicle, m/s.
func forward_speed() -> float:
	return linear_velocity.dot(global_basis.z)


func wheels_on_ground() -> int:
	return _contacts


func is_braking() -> bool:
	return _handbrake or (_throttle > 0.0 if _reversing else _brake > 0.0)


## Loss of grip of the worst wheel: 0 rolling, 1 sliding. For dust and squeal.
func skid() -> float:
	var worst := 0.0
	for i in _real_count:
		if _wheels[i].node.is_in_contact():
			worst = maxf(worst, 1.0 - _wheels[i].node.get_skidinfo())
	return worst


func is_flipped() -> bool:
	return global_basis.y.y < FLIP_UP


## Teleports, clears motion and stops interpolation from smearing the move.
func place(xform: Transform3D) -> void:
	global_transform = xform.orthonormalized()
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO
	_last_velocity = Vector3.ZERO
	_flip_time = 0.0
	_lean = 0.0
	reset_physics_interpolation()


## Puts the vehicle back on its wheels where it is, keeping its heading.
func recover() -> void:
	var forward := global_basis.z
	forward.y = 0.0
	if forward.length_squared() < 0.01:
		forward = global_basis.y
		forward.y = 0.0
	var basis_up := Basis(Vector3.UP, Contracts.yaw_facing(forward))
	place(Transform3D(basis_up, global_position + Vector3.UP * 0.6))


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_ENTER_TREE:
			# VehicleWheel3D takes its mount from its transform each time it
			# enters the tree, but physics moves that transform while driving.
			for rig in _wheels:
				rig.node.transform = rig.attach
		NOTIFICATION_READY:
			set_physics_process(true)
		NOTIFICATION_PHYSICS_PROCESS:
			if not _wheels.is_empty() and not freeze:
				_tick(get_physics_process_delta_time())


func _index_wheels() -> void:
	var front_z := -INF
	var rear_z := INF
	for i in _wheels.size():
		var rig := _wheels[i]
		if rig.mesh == null:
			continue
		_real_count += 1
		_driven_count += int(rig.driven)
		_rear_count += int(rig.rear)
		front_z = maxf(front_z, rig.mesh_rest.origin.z)
		rear_z = minf(rear_z, rig.mesh_rest.origin.z)
		for j in i:
			if _wheels[j].side * rig.side < 0.0 and absf(
					_wheels[j].mesh_rest.origin.z - rig.mesh_rest.origin.z) < 0.1:
				_axles.append(PackedInt32Array([j, i]))
	_wheelbase = maxf(front_z - rear_z, 1.0)


func _configure_body() -> void:
	collision_layer = Contracts.LAYER_VEHICLE
	collision_mask = (Contracts.LAYER_WORLD | Contracts.LAYER_PLAYER
		| Contracts.LAYER_VEHICLE | Contracts.LAYER_NPC | Contracts.LAYER_PROP
		| Contracts.LAYER_NO_VEHICLE)
	center_of_mass_mode = RigidBody3D.CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0.0, tuning.com_height,
		VehicleRigBuilder.centroid(_wheels).z + tuning.com_forward)
	linear_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	linear_damp = 0.0
	angular_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	angular_damp = 0.3
	contact_monitor = true
	max_contacts_reported = 6
	continuous_cd = tuning.top_speed_kmh > 90.0


func _tick(delta: float) -> void:
	var state := PhysicsServer3D.body_get_direct_state(get_rid())
	if state == null:
		return
	_check_impacts(state, delta)
	if not state.sleeping:
		_read_ground()
		var speed := forward_speed()
		_update_reverse(speed, delta)
		_update_steering(speed, delta)
		_update_drive(speed, delta)
		_apply_drag(speed)
		_apply_anti_roll()
		_apply_upright(state)
		_check_flip(delta)
	_update_gear(delta)
	_update_visuals(delta)


func _read_ground() -> void:
	_contacts = 0
	var touched: Node3D = null
	for i in _real_count:
		if _wheels[i].node.is_in_contact():
			_contacts += 1
			touched = _wheels[i].node.get_contact_body()
	if touched != null:
		_surface = touched.get_meta(&"surface", &"asphalt")
	var base: float = (tuning.grip * SURFACE_GRIP.get(_surface, 1.0)
		* weather_grip * grip_scale)
	for i in _real_count:
		var rig := _wheels[i]
		rig.node.wheel_friction_slip = base * (
			tuning.handbrake_grip if _handbrake and rig.rear else 1.0)


func _update_reverse(speed: float, delta: float) -> void:
	if _reversing:
		if _throttle > 0.0 and speed > -STOP_SPEED:
			_reversing = false
		elif not auto_reverse:
			_reversing = false
		return
	var wants := auto_reverse and _brake > 0.1 and _throttle == 0.0 and speed < STOP_SPEED
	_reverse_wait = _reverse_wait + delta if wants else 0.0
	if _reverse_wait >= REVERSE_DELAY:
		_reversing = true
		_reverse_wait = 0.0


func _update_steering(speed: float, delta: float) -> void:
	var limit := deg_to_rad(tuning.max_steer_deg)
	var grip_now := weather_grip * grip_scale * float(SURFACE_GRIP.get(_surface, 1.0))
	if absf(speed) > 1.0:
		limit = minf(limit, atan(_wheelbase * tuning.corner_accel * grip_now
			/ (speed * speed)))
	_steer_angle = move_toward(_steer_angle, -_steer * limit, tuning.steer_speed * delta)
	for i in _real_count:
		if _wheels[i].steered:
			_wheels[i].node.steering = _steer_angle


func _update_drive(speed: float, delta: float) -> void:
	var go := _brake if _reversing else _throttle
	var stop := _throttle if _reversing else _brake
	if towed:
		go = 0.0
	var pull := _engine_pull(absf(speed)) * go if engine_on else 0.0
	if stop > 0.0:
		pull = 0.0
	var decel := stop * tuning.brake_decel
	if is_zero_approx(go) and is_zero_approx(stop) and not towed:
		# Hold still on slopes; otherwise coast against the engine.
		decel = 3.0 if absf(speed) < STOP_SPEED else tuning.engine_braking
	var direction := -1.0 if _reversing else 1.0
	for i in _real_count:
		var rig := _wheels[i]
		rig.node.engine_force = (direction * pull / _driven_count) if rig.driven else 0.0
		# VehicleWheel3D.brake is an impulse per tick, shared by the wheels.
		var impulse := decel * mass * delta / _real_count
		if _handbrake and rig.rear:
			rig.node.engine_force = 0.0
			impulse += tuning.handbrake_decel * mass * delta / maxi(_rear_count, 1)
		rig.node.brake = impulse
	if is_instance_valid(trailer):
		trailer.set_inputs(0.0, stop, 0.0, _handbrake)


## Newtons available at this speed: constant pull, then constant power, cut at
## the top speed.
func _engine_pull(speed: float) -> float:
	if _driven_count == 0:
		return 0.0
	if _reversing:
		return tuning.engine_force * 0.6 if speed < tuning.reverse_kmh / 3.6 else 0.0
	var top := tuning.top_speed() * lerpf(0.35, 1.0, power_scale)
	if speed >= top:
		return 0.0
	var knee := tuning.top_speed() * tuning.power_knee
	return tuning.engine_force * power_scale * minf(1.0, knee / maxf(speed, 0.1))


## Air drag sized so that full power is just used up at the top speed.
func _apply_drag(speed: float) -> void:
	if tuning.engine_force <= 0.0:
		return
	var limit := tuning.top_speed() * TOP_SPEED_MARGIN
	var factor := tuning.engine_force * tuning.power_knee / TOP_SPEED_MARGIN / (limit * limit)
	apply_central_force(-linear_velocity * absf(speed) * factor)


func _apply_anti_roll() -> void:
	if tuning.anti_roll <= 0.0:
		return
	var up := global_basis.y
	for axle in _axles:
		var a := _wheels[axle[0]]
		var b := _wheels[axle[1]]
		if not a.node.is_in_contact() and not b.node.is_in_contact():
			continue
		var rate := a.node.suspension_stiffness * mass * tuning.anti_roll
		var force := up * (b.extension() - a.extension()) * rate
		apply_force(force, global_basis * a.attach.origin)
		apply_force(-force, global_basis * b.attach.origin)


## Damped spring towards the ground normal, about the roll axis. A towed or
## driven vehicle keeps its pitch; a parked trolley also needs pitch support.
func _apply_upright(state: PhysicsDirectBodyState3D) -> void:
	if tuning.upright <= 0.0 or (is_flipped() and not tuning.stabilisers):
		return
	var normal := Vector3.ZERO
	for i in _real_count:
		if _wheels[i].node.is_in_contact():
			normal += _wheels[i].node.get_contact_normal()
	normal = normal.normalized() if normal != Vector3.ZERO else Vector3.UP
	var error := global_basis.y.cross(normal)
	var rate := angular_velocity
	var frequency := tuning.upright
	if tuning.drive == VehicleTuning.Drive.NONE and not towed:
		error -= normal * error.dot(normal)
		rate -= normal * rate.dot(normal)
		frequency *= 3.0
	else:
		var axis := global_basis.z
		error = axis * error.dot(axis)
		rate = axis * rate.dot(axis)
	var accel := error * frequency * frequency - rate * 1.6 * frequency
	apply_torque(state.inverse_inertia_tensor.inverse() * accel)


func _update_gear(delta: float) -> void:
	var speed := absf(forward_speed())
	var next := -1
	var gear_top := tuning.reverse_kmh / 3.6
	if not _reversing:
		next = maxi(_gear, 1)
		if speed > _gear_top(next) * 0.96 and next < tuning.gears:
			next += 1
		elif next > 1 and speed < _gear_top(next - 1) * 0.75:
			next -= 1
		gear_top = _gear_top(next)
	if next != _gear:
		_gear = next
		gear_changed.emit(_gear)
	var target := 0.0
	if engine_on:
		var pedal := _brake if _reversing else _throttle
		target = tuning.idle_rpm + (1.0 - tuning.idle_rpm) * speed / maxf(gear_top, 1.0)
		target = minf(maxf(target, tuning.idle_rpm + pedal * 0.25), 1.0)
	_rpm = move_toward(_rpm, target, delta * 2.5)


## Low gears are short, as in a real gearbox.
func _gear_top(index: int) -> float:
	return tuning.top_speed() * pow(float(index) / tuning.gears, 1.25)


func _update_visuals(delta: float) -> void:
	if tuning.max_lean_deg > 0.0:
		var side_accel := angular_velocity.y * forward_speed()
		var limit := deg_to_rad(tuning.max_lean_deg)
		var target := clampf(-atan(side_accel / 9.8), -limit, limit)
		_lean = lerpf(_lean, target, 1.0 - exp(-8.0 * delta))
		model.rotation.z = _lean
	for i in _real_count:
		var rig := _wheels[i]
		# The lean carries the wheels too, so they are set in model space.
		rig.mesh.transform = rig.mesh_parent.affine_inverse() * rig.node.transform \
			* Transform3D(rig.mesh_rest.basis, Vector3.ZERO)
	if _handlebar != null:
		_handlebar.transform = _handlebar_rest * Transform3D(
			Basis(Vector3.UP, _steer_angle), Vector3.ZERO)


func _check_impacts(state: PhysicsDirectBodyState3D, delta: float) -> void:
	_impact_wait = maxf(_impact_wait - delta, 0.0)
	var change := state.linear_velocity - _last_velocity
	_last_velocity = state.linear_velocity
	if state.get_contact_count() == 0 or _impact_wait > 0.0:
		return
	var strongest := 0
	for i in state.get_contact_count():
		if state.get_contact_impulse(i).length_squared() \
				> state.get_contact_impulse(strongest).length_squared():
			strongest = i
	var speed_change := change.length()
	if speed_change < tuning.impact_speed:
		return
	_impact_wait = IMPACT_COOLDOWN
	# The change of momentum is exact; per-contact impulses are estimates.
	impacted.emit(state.get_contact_collider_position(strongest),
		speed_change * mass, speed_change, state.get_contact_collider_object(strongest))


func _check_flip(delta: float) -> void:
	if not is_flipped() or linear_velocity.length() > 1.5:
		_flip_time = 0.0
		return
	_flip_time += delta
	if _flip_time >= FLIP_SECONDS:
		_flip_time = 0.0
		flipped.emit()
		if auto_recover:
			recover()
