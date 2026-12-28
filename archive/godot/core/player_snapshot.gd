class_name PlayerSnapshot
extends RefCounted
## Written only by Player once per physics tick. Everyone else reads.

var position := Vector3.ZERO
var yaw := 0.0
var speed := 0.0 ## m/s
var health := 1.0
var stamina := 1.0
var food := 1.0
var in_vehicle := false
var on_foot_state: StringName = &"idle"
var camera_mode := Contracts.CameraMode.FOOT
var outfit: StringName = &"default"
