class_name MissionSnapshot
extends RefCounted
## Read-only view of a mission. Strings are already localised.

var id: StringName = &""
var chapter := 0
var title := ""
var briefing := ""
var objective_text := ""
var objective_type: StringName = &""
var objective_index := 0
var objective_count := 0
var progress := 0
var progress_total := 0
var time_left := -1.0 ## Seconds; negative means untimed.
var has_target := false
var target := Vector3.ZERO
var target_radius := 4.0
var reward := 0
