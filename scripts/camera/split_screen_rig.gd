class_name SplitScreenRig
extends CanvasLayer
## Split-screen co-op camera rig.
##
## Two SubViewports (left half = Bob, right half = Joe) sharing the root
## viewport's World2D (assigned in _ready via `world_2d` — the Godot 4 way;
## there is no `own_world_2d` flag in 4.x), so both render the SAME world:
## the players, the glass frame and all physics exist exactly once —
## nothing to synchronise. Each half has its own SplitPlayerCamera.
##
## The rig lives on CanvasLayer layer 1: above the world canvas (layer 0,
## so the split views cover the root viewport's own rendering) and below
## the HUD layers (mission HUD layer 2, result overlay layer 3, glass
## readout layer 10), which stay on top of both halves. Pressing the toggle action (Tab by default)
## switches between split-screen and the level's shared camera.
##
## Drop an instance of scenes/camera/split_screen_rig.tscn into any level
## that has Bob/Joe nodes; optionally point `shared_camera_path` at the
## level's SharedCamera to enable the toggle back to the shared view.

@export_group("References")
@export var bob_path: NodePath = ^"../Bob"
@export var joe_path: NodePath = ^"../Joe"
## Optional: the level's shared camera (disabled while split-screen is on).
## Leave empty in levels that have no shared camera.
@export var shared_camera_path: NodePath

@export_group("Mode")
## Start in split-screen (true) or shared-camera (false) mode.
@export var start_in_split_screen := true
## Input action that toggles between split-screen and shared camera.
@export var toggle_action := "toggle_camera_mode"

var _split := true
var _shared_camera: Camera2D
var _bob_camera: Camera2D
var _joe_camera: Camera2D

@onready var _halves: HBoxContainer = $Halves


func _ready() -> void:
	_ensure_toggle_action()

	var bob := get_node_or_null(bob_path) as Node2D
	var joe := get_node_or_null(joe_path) as Node2D
	if bob == null or joe == null:
		push_error("SplitScreenRig: cannot resolve players (bob_path=%s, joe_path=%s)" % [bob_path, joe_path])
		set_process(false)
		set_process_unhandled_input(false)
		return

	_shared_camera = get_node_or_null(shared_camera_path) as Camera2D
	_bob_camera = get_node("Halves/BobContainer/BobViewport/BobCamera") as Camera2D
	_joe_camera = get_node("Halves/JoeContainer/JoeViewport/JoeCamera") as Camera2D

	# Cameras run at runtime paths relative to themselves; hand them the
	# correct player/partner paths from the rig's point of view.
	# Share the root viewport's world with both halves (see header note),
	# and keep both halves rendering every frame while split-screen is on.
	var root_world := get_viewport().world_2d
	for cam in [_bob_camera, _joe_camera]:
		var vp := cam.get_viewport() as SubViewport
		vp.world_2d = root_world
		vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS

	_bob_camera.set("target_path", _bob_camera.get_path_to(bob))
	_bob_camera.set("partner_path", _bob_camera.get_path_to(joe))
	_joe_camera.set("target_path", _joe_camera.get_path_to(joe))
	_joe_camera.set("partner_path", _joe_camera.get_path_to(bob))

	set_split_screen(start_in_split_screen)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(toggle_action):
		set_split_screen(not _split)


func is_split_screen() -> bool:
	return _split


func set_split_screen(split: bool) -> void:
	_split = split
	_halves.visible = split
	if split:
		if _shared_camera != null:
			_shared_camera.enabled = false
		# Each sub-camera becomes current in its own viewport only.
		_bob_camera.make_current()
		_joe_camera.make_current()
	else:
		_halves.visible = false
		if _shared_camera != null:
			_shared_camera.enabled = true
			_shared_camera.make_current()


func _ensure_toggle_action() -> void:
	# The action is also defined in project.godot; this fallback keeps the
	# rig working in a level/project where it was not added yet.
	if InputMap.has_action(toggle_action):
		return
	InputMap.add_action(toggle_action)
	var event := InputEventKey.new()
	event.physical_keycode = KEY_TAB
	event.keycode = KEY_TAB
	InputMap.action_add_event(toggle_action, event)
