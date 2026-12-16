class_name SplitScreenRig
extends CanvasLayer
## Dynamic co-op camera: shared view when the pair is together, split
## screen when they spread out — with the split axis following how they
## spread. Built for collaboration: in split mode each half frames BOTH
## players and the glass (zooming out as needed), not just its own player.
##
##   players close (<= merge_distance)  -> one shared camera, full screen
##   players far   (>  split_distance)  -> split screen
##   split axis: mostly horizontal separation -> side-by-side halves
##               mostly vertical separation   -> stacked halves
##               (hysteresis on both distance and axis: no flickering)
##
## Both halves are SubViewports sharing the root viewport's World2D
## (assigned in _ready via `world_2d` — the Godot 4 way), so the players,
## glass and physics exist exactly once. The rig sits on CanvasLayer
## layer 1: above the world canvas (layer 0) and below the HUD layers
## (mission HUD 2, result overlay 3, glass readout 10).
##
## Tab (toggle_camera_mode) toggles AUTO mode on/off; off = always the
## shared camera. Drop an instance of scenes/camera/split_screen_rig.tscn
## into any level with Bob/Joe nodes; optionally point
## `shared_camera_path` at the level's SharedCamera for merge mode
## (levels without one get the first split camera's view — see
## _enter_shared).

enum Mode { SHARED, SPLIT_VERTICAL, SPLIT_HORIZONTAL }

@export_group("References")
@export var bob_path: NodePath = ^"../Bob"
@export var joe_path: NodePath = ^"../Joe"
## Optional: the level's shared camera, enabled in merged/shared mode.
@export var shared_camera_path: NodePath

@export_group("Auto behaviour")
## Start in auto mode (dynamic merge/split). Tab toggles it at runtime.
@export var start_in_auto_mode := true
## At or below this player distance (px) the view merges to shared.
## Perfect carry distance is ~440 px (4.0 m span + grips), so merging
## happens around normal carrying range.
@export var merge_distance := 430.0
## Past this distance the view splits. The gap between merge/split
## distances is hysteresis: the current mode persists inside the band.
@export var split_distance := 510.0
## One axis must dominate by this factor before the split axis flips.
@export_range(1.0, 3.0, 0.05) var axis_dominance := 1.25
## Input action toggling auto mode on/off.
@export var toggle_action := "toggle_camera_mode"

var _mode: Mode = Mode.SHARED
var _auto := true
var _bob: Node2D
var _joe: Node2D
var _shared_camera: Camera2D
var _bob_camera: Camera2D
var _joe_camera: Camera2D
var _bob_viewport: SubViewport
var _joe_viewport: SubViewport

@onready var _stage: Control = $Stage
@onready var _bob_container: SubViewportContainer = $Stage/BobContainer
@onready var _joe_container: SubViewportContainer = $Stage/JoeContainer
@onready var _divider: ColorRect = $Stage/Divider


func _ready() -> void:
	_ensure_toggle_action()
	_auto = start_in_auto_mode

	_bob = get_node_or_null(bob_path) as Node2D
	_joe = get_node_or_null(joe_path) as Node2D
	if _bob == null or _joe == null:
		push_error("SplitScreenRig: cannot resolve players (bob_path=%s, joe_path=%s)" % [bob_path, joe_path])
		set_process(false)
		set_process_unhandled_input(false)
		return

	_shared_camera = get_node_or_null(shared_camera_path) as Camera2D
	_bob_camera = get_node("Stage/BobContainer/BobViewport/BobCamera") as Camera2D
	_joe_camera = get_node("Stage/JoeContainer/JoeViewport/JoeCamera") as Camera2D
	_bob_viewport = _bob_camera.get_viewport() as SubViewport
	_joe_viewport = _joe_camera.get_viewport() as SubViewport

	# Share the root viewport's world with both halves, keep rendering.
	var root_world := get_viewport().world_2d
	for vp in [_bob_viewport, _joe_viewport]:
		vp.world_2d = root_world
		vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS

	# Cameras run at runtime paths relative to themselves; hand them the
	# correct player/partner paths from the rig's point of view.
	_bob_camera.set("target_path", _bob_camera.get_path_to(_bob))
	_bob_camera.set("partner_path", _bob_camera.get_path_to(_joe))
	_joe_camera.set("target_path", _joe_camera.get_path_to(_joe))
	_joe_camera.set("partner_path", _joe_camera.get_path_to(_bob))

	_stage.resized.connect(_relayout)
	# Decide the opening mode from the players' starting distance.
	_evaluate(true)
	call_deferred("_relayout")


func _process(_delta: float) -> void:
	_evaluate(false)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(toggle_action):
		_auto = not _auto
		if not _auto:
			_enter_shared()
		else:
			_evaluate(true)


func get_camera_mode() -> String:
	match _mode:
		Mode.SPLIT_VERTICAL:
			return "split_vertical"
		Mode.SPLIT_HORIZONTAL:
			return "split_horizontal"
		_:
			return "shared"


func is_auto_mode() -> bool:
	return _auto


func is_split_screen() -> bool:
	return _mode != Mode.SHARED


## Compatibility: true = auto-split on, false = forced shared.
func set_split_screen(split: bool) -> void:
	_auto = split
	if split:
		_evaluate(true)
	else:
		_enter_shared()


# --- mode state machine ---------------------------------------------------

func _evaluate(force_split_check: bool) -> void:
	if _bob == null or _joe == null:
		return
	if not _auto:
		if _mode != Mode.SHARED:
			_enter_shared()
		return

	var delta_vec := _joe.global_position - _bob.global_position
	var distance := delta_vec.length()

	match _mode:
		Mode.SHARED:
			if distance > split_distance:
				_enter_split(_axis_for(delta_vec))
		Mode.SPLIT_VERTICAL, Mode.SPLIT_HORIZONTAL:
			if distance <= merge_distance and _shared_camera != null:
				_enter_shared()
			else:
				var want := _axis_for(delta_vec)
				if want != _mode:
					# Only called when the other axis dominates clearly.
					_enter_split(want)


func _axis_for(delta_vec: Vector2) -> Mode:
	var adx := absf(delta_vec.x)
	var ady := absf(delta_vec.y)
	# Flip axis only when the other axis dominates by `axis_dominance`.
	match _mode:
		Mode.SPLIT_VERTICAL:
			return Mode.SPLIT_HORIZONTAL if ady > adx * axis_dominance else Mode.SPLIT_VERTICAL
		Mode.SPLIT_HORIZONTAL:
			return Mode.SPLIT_VERTICAL if adx > ady * axis_dominance else Mode.SPLIT_HORIZONTAL
		_:
			return Mode.SPLIT_VERTICAL if adx >= ady else Mode.SPLIT_HORIZONTAL


func _enter_shared() -> void:
	_mode = Mode.SHARED
	_stage.visible = false
	if _shared_camera != null:
		_shared_camera.enabled = true
		_shared_camera.make_current()
	else:
		# No shared camera assigned: merging is impossible, so stay split
		# (levels should assign shared_camera_path — Museum/Playground do).
		_mode = Mode.SPLIT_VERTICAL
		_stage.visible = true
		_relayout()


func _enter_split(axis: Mode) -> void:
	_mode = axis
	if _shared_camera != null:
		_shared_camera.enabled = false
	_stage.visible = true
	_bob_camera.make_current()
	_joe_camera.make_current()
	_relayout()


# --- layout ---------------------------------------------------------------

func _relayout() -> void:
	if _stage == null or _stage.size.x <= 0.0:
		return
	var half := _stage.size * 0.5
	var thickness := 4.0
	match _mode:
		Mode.SPLIT_VERTICAL:
			_set_half(_bob_container, _bob_viewport,
				Rect2(Vector2.ZERO, Vector2(half.x - thickness * 0.5, _stage.size.y)))
			_set_half(_joe_container, _joe_viewport,
				Rect2(Vector2(half.x + thickness * 0.5, 0), Vector2(half.x - thickness * 0.5, _stage.size.y)))
			_divider.position = Vector2(half.x - thickness * 0.5, 0)
			_divider.size = Vector2(thickness, _stage.size.y)
		Mode.SPLIT_HORIZONTAL:
			_set_half(_bob_container, _bob_viewport,
				Rect2(Vector2.ZERO, Vector2(_stage.size.x, half.y - thickness * 0.5)))
			_set_half(_joe_container, _joe_viewport,
				Rect2(Vector2(0, half.y + thickness * 0.5), Vector2(_stage.size.x, half.y - thickness * 0.5)))
			_divider.position = Vector2(0, half.y - thickness * 0.5)
			_divider.size = Vector2(_stage.size.x, thickness)
		_:
			pass


func _set_half(container: SubViewportContainer, vp: SubViewport, rect: Rect2) -> void:
	# Size the viewport first: a SubViewportContainer's minimum size comes
	# from its viewport, so the viewport must already be the target size
	# or the container refuses to shrink (crucial for stacked halves).
	vp.size = Vector2i(maxi(int(rect.size.x), 2), maxi(int(rect.size.y), 2))
	container.position = rect.position
	container.size = rect.size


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
