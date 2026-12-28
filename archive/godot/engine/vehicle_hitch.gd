class_name VehicleHitch
extends RefCounted
## Couples a towed vehicle (the cane trolley) to a tractor with a ball joint
## between their "Hitch" empties.

const JOINT_NAME := "HitchJoint"
const NODE_NAME := "Hitch"


## Moves the trailer into place behind the tractor and joins them. Both must
## already be in the tree under the same world. Returns null on failure.
static func attach(tractor: VehiclePhysics, trailer: VehiclePhysics) -> PinJoint3D:
	if tractor == null or trailer == null or not tractor.is_inside_tree() \
			or not trailer.is_inside_tree():
		push_error("VehicleHitch: tractor and trailer must be in the tree")
		return null
	var ball := hitch_point(tractor)
	var eye := hitch_point(trailer)
	if not ball.is_finite() or not eye.is_finite():
		push_error("VehicleHitch: a '%s' node is missing" % NODE_NAME)
		return null
	detach(tractor)
	var basis := tractor.global_basis.orthonormalized()
	var anchor := tractor.global_transform * ball
	trailer.place(Transform3D(basis, anchor - basis * eye))
	trailer.linear_velocity = tractor.linear_velocity
	var joint := PinJoint3D.new()
	joint.name = JOINT_NAME
	joint.exclude_nodes_from_collision = true
	joint.position = ball
	tractor.add_child(joint)
	joint.node_a = joint.get_path_to(tractor)
	joint.node_b = joint.get_path_to(trailer)
	tractor.trailer = trailer
	trailer.towed = true
	return joint


static func detach(tractor: VehiclePhysics) -> void:
	var joint := tractor.get_node_or_null(JOINT_NAME)
	if joint != null:
		tractor.remove_child(joint)
		joint.queue_free()
	if is_instance_valid(tractor.trailer):
		tractor.trailer.towed = false
	tractor.trailer = null


## Hitch in body space, or Vector3.INF when the model has none.
static func hitch_point(vehicle: VehiclePhysics) -> Vector3:
	var node := vehicle.find_child(NODE_NAME, true, false) as Node3D
	return VehicleRigBuilder.body_space(node, vehicle).origin if node != null else Vector3.INF
