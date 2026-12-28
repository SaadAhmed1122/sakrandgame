class_name VehicleRigBuilder
extends RefCounted
## Turns a vehicle model that follows the asset contract into physics: wheel
## nodes from the Wheel_* meshes and shapes from the imported static bodies.

const GRAVITY := 9.8
const STEERED: Array[StringName] = [&"Wheel_FL", &"Wheel_FR", &"Wheel_F"]
const REAR: Array[StringName] = [
	&"Wheel_RL", &"Wheel_RR", &"Wheel_R", &"Wheel_ML", &"Wheel_MR",
	&"Wheel_TL", &"Wheel_TR",
]
const MIN_RADIUS := 0.12
const MAX_RADIUS := 1.2
const STABILISER_OFFSET := 0.45
## Stabilisers hang clear of flat ground and touch only when the bike tips.
const STABILISER_CLEARANCE := 0.03


## Adds VehicleWheel3D children to body. Empty when the model has no wheels.
static func build_wheels(body: VehicleBody3D, model: Node3D,
		tuning: VehicleTuning) -> Array[VehicleWheelRig]:
	var rigs: Array[VehicleWheelRig] = []
	for wheel_name in Contracts.WHEEL_NODES:
		var mesh := model.find_child(wheel_name, true, false) as Node3D
		if mesh != null:
			rigs.append(_rig_for(mesh, wheel_name, body, model, tuning))
	if rigs.is_empty():
		return rigs
	var count := rigs.size()
	if tuning.stabilisers:
		var middle := centroid(rigs)
		for side: float in [1.0, -1.0]:
			rigs.append(_stabiliser(side, middle, rigs[0], tuning))
	for rig in rigs:
		_configure(rig, count, tuning)
		body.add_child(rig.node)
	return rigs


## Mean position of the real wheels, so that they carry equal loads.
static func centroid(rigs: Array[VehicleWheelRig]) -> Vector3:
	var sum := Vector3.ZERO
	var count := 0
	for rig in rigs:
		if rig.mesh != null:
			sum += rig.mesh_rest.origin
			count += 1
	return sum / maxi(count, 1)


## Moves the shapes of the "-colonly" static bodies onto the vehicle. Returns
## the number of shapes.
static func adopt_collision(body: VehicleBody3D, model: Node3D) -> int:
	var count := 0
	for found: Node in model.find_children("*", "StaticBody3D", true, false):
		for child in found.get_children():
			var shape := child as CollisionShape3D
			if shape == null:
				continue
			var xform := body_space(shape, body)
			found.remove_child(shape)
			shape.owner = null
			body.add_child(shape)
			shape.transform = xform
			count += 1
		found.get_parent().remove_child(found)
		found.queue_free()
	return count


## Transform of a descendant in the space of an ancestor, in or out of the tree.
static func body_space(node: Node3D, ancestor: Node) -> Transform3D:
	var xform := node.transform
	var parent := node.get_parent()
	while parent != null and parent != ancestor:
		if parent is Node3D:
			xform = (parent as Node3D).transform * xform
		parent = parent.get_parent()
	return xform


static func _rig_for(mesh: Node3D, wheel_name: StringName, body: Node,
		model: Node3D, tuning: VehicleTuning) -> VehicleWheelRig:
	var rig := VehicleWheelRig.new()
	rig.mesh = mesh
	rig.mesh_rest = body_space(mesh, body)
	if mesh.get_parent() != model:
		rig.mesh_parent = body_space(mesh.get_parent() as Node3D, model)
	rig.steered = wheel_name in STEERED
	rig.rear = wheel_name in REAR
	rig.side = signf(rig.mesh_rest.origin.x) if absf(rig.mesh_rest.origin.x) > 0.05 else 0.0
	match tuning.drive:
		VehicleTuning.Drive.REAR:
			rig.driven = rig.rear
		VehicleTuning.Drive.FRONT:
			rig.driven = rig.steered
		VehicleTuning.Drive.ALL:
			rig.driven = true
	rig.node = VehicleWheel3D.new()
	rig.node.name = "Physics" + wheel_name
	# The model stands on the ground, so the hub height is the radius.
	var hub := rig.hub_height()
	if hub < MIN_RADIUS or hub > MAX_RADIUS:
		push_warning("VehiclePhysics: %s hub is at %.2f m; using radius %.2f" % [
			wheel_name, hub, tuning.wheel_radius])
		hub = tuning.wheel_radius
	rig.node.wheel_radius = hub
	return rig


static func _stabiliser(side: float, middle: Vector3, like: VehicleWheelRig,
		tuning: VehicleTuning) -> VehicleWheelRig:
	var rig := VehicleWheelRig.new()
	rig.side = side
	rig.mesh_rest.origin = Vector3(side * STABILISER_OFFSET,
		like.hub_height() + STABILISER_CLEARANCE + tuning.suspension_sag, middle.z)
	rig.node = VehicleWheel3D.new()
	rig.node.name = "StabiliserL" if side > 0.0 else "StabiliserR"
	rig.node.wheel_radius = like.node.wheel_radius
	return rig


static func _configure(rig: VehicleWheelRig, count: int, tuning: VehicleTuning) -> void:
	var wheel := rig.node
	var sag := tuning.suspension_sag
	var rest := sag + tuning.suspension_bump
	# Each spring carries mass / count; Godot scales the rate by body mass.
	var total_rate := GRAVITY / sag
	wheel.suspension_stiffness = total_rate / count
	var damping := 2.0 * tuning.damping_ratio * sqrt(total_rate) / count
	wheel.damping_compression = damping * 0.8
	wheel.damping_relaxation = damping * 1.2
	wheel.suspension_max_force = tuning.mass * GRAVITY * 6.0 / count
	wheel.wheel_rest_length = rest
	wheel.suspension_travel = rest
	wheel.wheel_roll_influence = tuning.roll_influence
	wheel.wheel_friction_slip = tuning.grip if rig.mesh != null else 0.02
	wheel.use_as_steering = false
	wheel.use_as_traction = false
	rig.attach = Transform3D(Basis.IDENTITY,
		rig.mesh_rest.origin + Vector3.UP * (rest - sag))
	wheel.transform = rig.attach
