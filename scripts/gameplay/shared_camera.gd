class_name SharedCamera
extends Camera2D
## Checkpoint 5.5: one co-op camera that keeps both players in frame.
## The camera follows the midpoint of Bob and Joe, eases toward each new
## framing, and zooms out only when the pair spread too far apart.
## It never changes player positions or gameplay state.

@export_group("References")
@export var bob_path: NodePath = ^"../Bob"
@export var joe_path: NodePath = ^"../Joe"

@export_group("Framing")
## The playable room. The camera never shows beyond these bounds.
@export var room_bounds := Rect2(0.0, 0.0, 1152.0, 648.0)
## Breathing room around the players before the camera has to zoom out.
@export var framing_padding := Vector2(150.0, 120.0)
## Most zoomed-in the camera is allowed to get when the pair is close.
@export_range(0.5, 3.0, 0.01) var max_zoom := 1.08
## Furthest the camera is allowed to zoom out for a wide pair.
@export_range(0.4, 2.0, 0.01) var min_zoom := 0.72

@export_group("Smoothing")
## Higher values settle faster. 0 disables smoothing for that axis.
@export_range(0.0, 20.0, 0.1) var position_smoothing := 6.0
@export_range(0.0, 20.0, 0.1) var zoom_smoothing := 4.0

var _bob: Node2D
var _joe: Node2D
var _target_zoom := 1.0


func _ready() -> void:
	_bob = get_node_or_null(bob_path) as Node2D
	_joe = get_node_or_null(joe_path) as Node2D
	if _bob == null or _joe == null:
		push_error("SharedCamera: cannot resolve players (bob_path=%s, joe_path=%s)" % [bob_path, joe_path])
		set_process(false)
		return

	make_current()
	# Start already framed instead of easing in from the origin.
	_target_zoom = _desired_zoom()
	zoom = Vector2.ONE * _target_zoom
	position = _clamped_position(_midpoint(), _target_zoom)


func _process(delta: float) -> void:
	if _bob == null or _joe == null:
		return

	_target_zoom = _desired_zoom()

	var position_weight := _smoothing_weight(position_smoothing, delta)
	var desired_position := _clamped_position(_midpoint(), zoom.x)
	position = position.lerp(desired_position, position_weight)

	var zoom_weight := _smoothing_weight(zoom_smoothing, delta)
	var next_zoom := lerpf(zoom.x, _target_zoom, zoom_weight)
	zoom = Vector2.ONE * next_zoom

	# Changing zoom changes how much room the camera needs at the edges.
	position = _clamped_position(position, next_zoom)


func _midpoint() -> Vector2:
	return (_bob.global_position + _joe.global_position) * 0.5


func _desired_zoom() -> float:
	var bob_pos := _bob.global_position
	var joe_pos := _joe.global_position
	var top_left := Vector2(minf(bob_pos.x, joe_pos.x), minf(bob_pos.y, joe_pos.y)) - framing_padding
	var bottom_right := Vector2(maxf(bob_pos.x, joe_pos.x), maxf(bob_pos.y, joe_pos.y)) + framing_padding
	var content_size := bottom_right - top_left

	var viewport_size := get_viewport_rect().size
	var fit_x := viewport_size.x / maxf(content_size.x, 1.0)
	var fit_y := viewport_size.y / maxf(content_size.y, 1.0)
	return clampf(minf(fit_x, fit_y), min_zoom, max_zoom)


func _clamped_position(candidate: Vector2, zoom_value: float) -> Vector2:
	var safe_zoom := maxf(zoom_value, 0.01)
	var half_view := get_viewport_rect().size * 0.5 / safe_zoom
	var min_position := room_bounds.position + half_view
	var max_position := room_bounds.end - half_view

	var clamped := candidate
	if min_position.x > max_position.x:
		clamped.x = room_bounds.get_center().x
	else:
		clamped.x = clampf(candidate.x, min_position.x, max_position.x)
	if min_position.y > max_position.y:
		clamped.y = room_bounds.get_center().y
	else:
		clamped.y = clampf(candidate.y, min_position.y, max_position.y)
	return clamped


func _smoothing_weight(smoothing: float, delta: float) -> float:
	if smoothing <= 0.0:
		return 1.0
	return 1.0 - exp(-smoothing * delta)


func get_debug_state() -> Dictionary:
	return {
		"position": global_position,
		"zoom": zoom.x,
		"target_zoom": _target_zoom,
		"midpoint": _midpoint() if _bob != null and _joe != null else Vector2.ZERO,
		"bob_visible": _is_on_screen(_bob.global_position) if _bob != null else false,
		"joe_visible": _is_on_screen(_joe.global_position) if _joe != null else false,
	}


func _is_on_screen(world_position: Vector2) -> bool:
	var viewport_size := get_viewport_rect().size
	var half_world := viewport_size * 0.5 / maxf(zoom.x, 0.01)
	var local := world_position - global_position
	return absf(local.x) <= half_world.x and absf(local.y) <= half_world.y
