class_name SplitPlayerCamera
extends Camera2D
## One half of the split-screen co-op view: follows a single player inside
## its own SubViewport (both halves render the same shared world).
##
## The camera eases after its player with a small velocity look-ahead, stays
## inside the room bounds, and zooms out as the two players separate so the
## partner (and the glass frame between them) stays readable. It never
## moves players or changes gameplay state.

@export_group("References")
## Set by SplitScreenRig at runtime (paths are camera-relative there).
@export var target_path: NodePath
@export var partner_path: NodePath

@export_group("Framing")
## The playable room. The camera never shows beyond these bounds.
@export var room_bounds := Rect2(0.0, 0.0, 1152.0, 648.0)
## Zoom when the pair is together.
@export_range(0.5, 3.0, 0.01) var max_zoom := 1.05
## Zoom when the pair is at (or beyond) `separation_full_zoom_out` apart.
@export_range(0.3, 2.0, 0.01) var min_zoom := 0.55
## Player distance (world units) at which the zoom reaches `min_zoom`.
@export var separation_full_zoom_out := 650.0
## How far ahead of the target to look, scaled by its velocity.
@export_range(0.0, 0.6, 0.01) var lookahead_time := 0.22

@export_group("Smoothing")
## Higher values settle faster. 0 disables smoothing.
@export_range(0.0, 20.0, 0.1) var position_smoothing := 6.0
@export_range(0.0, 20.0, 0.1) var zoom_smoothing := 4.0

var _target: Node2D
var _partner: Node2D
var _target_zoom := 1.0


func _ready() -> void:
	make_current()
	# SplitScreenRig assigns target_path right after this (children ready
	# before parents), so resolution may only complete on the first
	# _process call — see _resolve_targets().
	if _resolve_targets():
		_snap_to_target()


func _process(delta: float) -> void:
	if _target == null:
		if _resolve_targets():
			_snap_to_target()
		return

	_target_zoom = _desired_zoom()

	var position_weight := _smoothing_weight(position_smoothing, delta)
	position = position.lerp(_clamped_position(_desired_position(), zoom.x), position_weight)

	var zoom_weight := _smoothing_weight(zoom_smoothing, delta)
	var next_zoom := lerpf(zoom.x, _target_zoom, zoom_weight)
	zoom = Vector2.ONE * next_zoom

	# Changing zoom changes how much room the camera needs at the edges.
	position = _clamped_position(position, next_zoom)


func _resolve_targets() -> bool:
	if target_path.is_empty():
		return false
	_target = get_node_or_null(target_path) as Node2D
	_partner = get_node_or_null(partner_path) as Node2D
	if _target == null:
		return false
	return true


func _snap_to_target() -> void:
	# Start already framed instead of easing in from the origin.
	_target_zoom = _desired_zoom()
	zoom = Vector2.ONE * _target_zoom
	position = _clamped_position(_desired_position(), _target_zoom)


func _desired_position() -> Vector2:
	var result := _target.global_position
	# Look ahead in the direction of travel so the player doesn't sit on
	# the leading edge of their half. CharacterBody2D exposes `velocity`.
	var velocity := _target.get("velocity") as Vector2
	if velocity != Vector2.ZERO:
		var ahead := velocity * lookahead_time
		if ahead.length() > 70.0:
			ahead = ahead.normalized() * 70.0
		result += ahead
	return result


func _desired_zoom() -> float:
	if _partner == null:
		return max_zoom
	var separation := _target.global_position.distance_to(_partner.global_position)
	var t := clampf(separation / maxf(separation_full_zoom_out, 1.0), 0.0, 1.0)
	# Zoom out as the pair separates — but never past the point where this
	# half's view height exceeds the room height (that only adds empty
	# overscan above/below the room). For a vertical split the half keeps
	# the full window height, so this floor is usually viewport_h/room_h.
	var fit_zoom := get_viewport_rect().size.y / maxf(room_bounds.size.y, 1.0)
	var floor_zoom := minf(fit_zoom, max_zoom)
	return clampf(lerpf(max_zoom, min_zoom, t), floor_zoom, max_zoom)


func _clamped_position(candidate: Vector2, zoom_value: float) -> Vector2:
	# NOTE: get_viewport_rect() is this camera's own SubViewport (one half),
	# not the full window — that is exactly what split-screen needs.
	var half_view := get_viewport_rect().size * 0.5 / maxf(zoom_value, 0.01)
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
		"target": _target.global_position if _target != null else Vector2.ZERO,
		"partner": _partner.global_position if _partner != null else Vector2.ZERO,
		"viewport_size": get_viewport_rect().size,
	}
