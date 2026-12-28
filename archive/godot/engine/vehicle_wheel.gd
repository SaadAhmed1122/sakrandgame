class_name VehicleWheelRig
extends RefCounted
## One physics wheel and the model node that shows it. Used by VehiclePhysics.

var node: VehicleWheel3D
var mesh: Node3D ## Null for hidden stabiliser wheels.
var mesh_rest := Transform3D.IDENTITY ## Mesh in body space, at rest.
var mesh_parent := Transform3D.IDENTITY ## Mesh parent in model space.
var attach := Transform3D.IDENTITY ## Suspension mount in body space.
var steered := false
var driven := false
var rear := false
var side := 0.0 ## +1 left, -1 right, 0 centre


func hub_height() -> float:
	return mesh_rest.origin.y


## Metres the wheel hangs below its mount.
func extension() -> float:
	return attach.origin.y - node.position.y
