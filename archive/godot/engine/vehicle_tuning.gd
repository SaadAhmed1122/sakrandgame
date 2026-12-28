class_name VehicleTuning
extends Resource
## Handling description of one vehicle type. VehicleTunings supplies the
## defaults; VehiclePhysics reads it and never writes to it.

enum Drive { REAR, FRONT, ALL, NONE }

@export var mass := 1200.0 ## kg
@export var drive := Drive.REAR

@export_group("Engine")
## Total pull at low speed, in newtons. Falls as power / speed above the knee.
@export var engine_force := 5000.0
## Speed, as a share of the top speed, where the engine becomes power limited.
@export_range(0.05, 1.0) var power_knee := 0.3
@export var top_speed_kmh := 120.0
@export var reverse_kmh := 25.0
@export_range(1, 8) var gears := 5
@export_range(0.0, 0.9) var idle_rpm := 0.16
## Slowing with no pedal pressed, m/s^2.
@export var engine_braking := 0.6

@export_group("Brakes")
@export var brake_decel := 7.5 ## m/s^2 at full pedal
@export var handbrake_decel := 5.0 ## m/s^2, rear wheels
## Rear grip left while the handbrake is on.
@export_range(0.1, 1.0) var handbrake_grip := 0.55

@export_group("Steering")
@export var max_steer_deg := 34.0
## Steering is reduced with speed so that a full turn asks for this much
## sideways acceleration, m/s^2.
@export var corner_accel := 6.5
@export var steer_speed := 2.6 ## rad/s

@export_group("Suspension")
@export var suspension_sag := 0.07 ## metres under its own weight
@export var suspension_bump := 0.12 ## metres of extra travel
@export_range(0.05, 1.5) var damping_ratio := 0.45
@export var grip := 1.5
@export_range(0.0, 1.0) var roll_influence := 0.25
## Used when the model does not show a believable hub height.
@export var wheel_radius := 0.32

@export_group("Stability")
@export var com_height := 0.45 ## metres above ground
@export var com_forward := 0.0 ## metres ahead of the wheel centroid
@export var anti_roll := 0.3 ## share of the spring rate moved across an axle
## Upright assist: natural frequency in rad/s. 0 turns it off.
@export var upright := 0.0
@export var stabilisers := false ## hidden side wheels, for motorbikes
@export var max_lean_deg := 0.0 ## visual lean into turns

@export_group("Impacts")
## Change of speed, m/s, from which a contact counts as an impact.
@export var impact_speed := 1.2


func top_speed() -> float:
	return top_speed_kmh / 3.6
