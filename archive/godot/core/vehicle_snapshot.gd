class_name VehicleSnapshot
extends RefCounted
## The player's current vehicle. Valid only while PlayerSnapshot.in_vehicle.

var id: StringName = &""
var display_name := ""
var speed_kmh := 0.0
var health := 1.0
var fuel := 1.0
var gear := 1 ## -1 is reverse
var rpm_ratio := 0.0
var headlights := false
var handbrake := false
var radio_station := 0 ## 0 is off
