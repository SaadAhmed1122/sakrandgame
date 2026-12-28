class_name Contracts
extends RefCounted
## Single authoritative contract between agents. Constants and pure helpers only.
## Change this file first, then providers and consumers (see docs/ARCHITECTURE.md).

const VERSION := 1

enum State { BOOT, MENU, LOADING, PLAYING, PAUSED, GAME_OVER, VICTORY }
enum Weather { CLEAR, HAZE, DUST_STORM, RAIN }
enum Difficulty { EASY, NORMAL, HARD }
enum CameraMode { FOOT, CHASE, CLOSE, HOOD, PHOTO }
enum DriveInput { THROTTLE, BRAKE, STEER, HANDBRAKE }
enum NpcRole { PEDESTRIAN, SHOPKEEPER, VENDOR, FARMER, POLICE, STUDENT }
enum MissionStatus { LOCKED, AVAILABLE, ACTIVE, COMPLETED }

## Transitions allowed by GameState.request_state().
const TRANSITIONS := {
	State.BOOT: [State.MENU],
	State.MENU: [State.LOADING],
	State.LOADING: [State.PLAYING, State.MENU],
	State.PLAYING: [State.PAUSED, State.GAME_OVER, State.VICTORY],
	State.PAUSED: [State.PLAYING, State.MENU, State.LOADING],
	State.GAME_OVER: [State.LOADING, State.MENU],
	State.VICTORY: [State.PLAYING, State.MENU],
}

# --- Physics layers (bit values, use for collision_layer / collision_mask) ---
const LAYER_WORLD := 1 << 0      ## terrain, roads, buildings
const LAYER_PLAYER := 1 << 1
const LAYER_VEHICLE := 1 << 2
const LAYER_NPC := 1 << 3
const LAYER_PROP := 1 << 4       ## movable or thin props
const LAYER_TRIGGER := 1 << 5    ## Area3D only
const LAYER_CAMERA := 1 << 6     ## extra camera blockers
const LAYER_NO_VEHICLE := 1 << 7 ## shrine/mosque courtyards: blocks vehicles only

# --- Groups ---
const GROUP_PLAYER := &"player"
const GROUP_VEHICLE := &"vehicle"
const GROUP_TRAFFIC := &"traffic"
const GROUP_NPC := &"npc"
const GROUP_POLICE := &"police"
const GROUP_INTERACTABLE := &"interactable"
const GROUP_NIGHT_LIGHT := &"night_light"

# --- Objective types: MissionManager implements exactly these ---
const OBJ_GOTO := &"goto"
const OBJ_ENTER_VEHICLE := &"enter_vehicle"
const OBJ_DRIVE_TO := &"drive_to"
const OBJ_DELIVER := &"deliver"
const OBJ_FOLLOW := &"follow"
const OBJ_COLLECT := &"collect"
const OBJ_CHECKPOINTS := &"checkpoints"
const OBJ_ESCORT := &"escort"
const OBJ_WAIT := &"wait"
const OBJ_TALK := &"talk"
const OBJ_PHOTO := &"photo"
const OBJ_LOSE_WANTED := &"lose_wanted"
const OBJ_SURVIVE := &"survive"
const OBJ_MINIGAME := &"minigame"
const OBJECTIVE_TYPES: Array[StringName] = [
	OBJ_GOTO, OBJ_ENTER_VEHICLE, OBJ_DRIVE_TO, OBJ_DELIVER, OBJ_FOLLOW,
	OBJ_COLLECT, OBJ_CHECKPOINTS, OBJ_ESCORT, OBJ_WAIT, OBJ_TALK, OBJ_PHOTO,
	OBJ_LOSE_WANTED, OBJ_SURVIVE, OBJ_MINIGAME,
]

# --- Asset ids ---
const VEHICLE_IDS: Array[StringName] = [
	&"motorbike", &"rickshaw", &"van", &"sedan", &"truck",
	&"tractor_trolley", &"bus", &"police_pickup", &"ambulance",
]
const CHARACTER_IDS: Array[StringName] = [
	&"player", &"man_a", &"man_b", &"man_cap", &"man_ajrak", &"elder",
	&"woman_a", &"woman_b", &"vendor", &"farmer", &"student_m", &"student_f",
	&"police",
]
const ANIMATIONS: Array[StringName] = [
	&"idle", &"walk", &"run", &"sprint", &"jump", &"fall", &"crouch_idle",
	&"crouch_walk", &"talk", &"sit", &"drive", &"ride", &"knockdown",
	&"get_up", &"wave",
]
const WHEEL_NODES: Array[StringName] = [
	&"Wheel_FL", &"Wheel_FR", &"Wheel_RL", &"Wheel_RR",
	&"Wheel_F", &"Wheel_R", &"Wheel_ML", &"Wheel_MR",
	&"Wheel_TL", &"Wheel_TR",
]

const MODEL_DIR := "res://assets/models/"
const TEXTURE_DIR := "res://assets/textures/"
const AUDIO_DIR := "res://assets/audio/"
const CITY_JSON := "res://data/city.json"
const MISSIONS_JSON := "res://data/missions.json"
const BALANCE_JSON := "res://data/balance.json"
const UI_STRINGS_JSON := "res://data/ui_strings.json"

# --- World ---
const ORIGIN_LAT := 26.13806
const ORIGIN_LON := 68.27306
const CHUNK_SIZE := 256.0

# --- Input actions ---
const ACT_FORWARD := &"move_forward"
const ACT_BACK := &"move_back"
const ACT_LEFT := &"move_left"
const ACT_RIGHT := &"move_right"
const ACT_LOOK_LEFT := &"look_left"
const ACT_LOOK_RIGHT := &"look_right"
const ACT_LOOK_UP := &"look_up"
const ACT_LOOK_DOWN := &"look_down"
const ACT_SPRINT := &"sprint"
const ACT_WALK := &"walk_toggle"
const ACT_JUMP := &"jump"
const ACT_CROUCH := &"crouch"
const ACT_INTERACT := &"interact"
const ACT_VEHICLE := &"enter_exit"
const ACT_THROTTLE := &"throttle"
const ACT_BRAKE := &"brake"
const ACT_HANDBRAKE := &"handbrake"
const ACT_HORN := &"horn"
const ACT_LIGHTS := &"headlights"
const ACT_CAMERA := &"camera_mode"
const ACT_RADIO := &"radio_next"
const ACT_MAP := &"map"
const ACT_PHONE := &"phone"
const ACT_PHOTO := &"photo_mode"
const ACT_PAUSE := &"pause"
const ACT_QUICKSAVE := &"quicksave"

## action -> bindings. "k:<key>" physical key, "m:<n>" mouse button,
## "j:<n>" joypad button, "a:<axis><+|->" joypad axis.
## Vehicles steer with move_left/right. core/build_input_map.gd writes these
## into project.godot; InputService uses them for "reset to defaults".
const DEFAULT_BINDINGS := {
	ACT_FORWARD: ["k:W", "k:Up", "a:1-"],
	ACT_BACK: ["k:S", "k:Down", "a:1+"],
	ACT_LEFT: ["k:A", "k:Left", "a:0-"],
	ACT_RIGHT: ["k:D", "k:Right", "a:0+"],
	ACT_LOOK_LEFT: ["a:2-"],
	ACT_LOOK_RIGHT: ["a:2+"],
	ACT_LOOK_UP: ["a:3-"],
	ACT_LOOK_DOWN: ["a:3+"],
	ACT_SPRINT: ["k:Shift", "j:7"],
	ACT_WALK: ["k:CapsLock"],
	ACT_JUMP: ["k:Space", "j:0"],
	ACT_CROUCH: ["k:C", "j:8"],
	ACT_INTERACT: ["k:E", "j:2"],
	ACT_VEHICLE: ["k:F", "j:3"],
	ACT_THROTTLE: ["k:W", "k:Up", "a:5+"],
	ACT_BRAKE: ["k:S", "k:Down", "a:4+"],
	ACT_HANDBRAKE: ["k:Space", "j:0"],
	ACT_HORN: ["k:H", "j:7"],
	ACT_LIGHTS: ["k:L", "j:13"],
	ACT_CAMERA: ["k:V", "j:9"],
	ACT_RADIO: ["k:R", "j:14"],
	ACT_MAP: ["k:M", "j:4"],
	ACT_PHONE: ["k:Tab", "j:11"],
	ACT_PHOTO: ["k:P", "j:12"],
	ACT_PAUSE: ["k:Escape", "j:6"],
	ACT_QUICKSAVE: ["k:F5"],
}


## Data space (x east, y north, z up) to Godot space.
static func to_world(x: float, y: float, z: float = 0.0) -> Vector3:
	return Vector3(x, z, -y)


## Godot space to data space (x east, y north).
static func to_data(p: Vector3) -> Vector2:
	return Vector2(p.x, -p.z)


## Data rot_deg to Godot yaw. All assets face +Z, so 0 faces south.
static func to_yaw(rot_deg: float) -> float:
	return deg_to_rad(rot_deg)


## Yaw that makes a +Z-forward asset face along a Godot-space direction.
static func yaw_facing(dir: Vector3) -> float:
	return atan2(dir.x, dir.z)


static func chunk_of(p: Vector3) -> Vector2i:
	return Vector2i(floori(p.x / CHUNK_SIZE), floori(p.z / CHUNK_SIZE))


static func state_name(s: State) -> String:
	return State.keys()[s]
