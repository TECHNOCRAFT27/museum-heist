class_name SplitPlayerCamera
extends Camera2D
## One half of the split-screen co-op view: follows its player inside its
## own SubViewport (both halves render the same shared world).
##
## Collaboration framing: the camera biases toward the pair midpoint and
## zooms out so BOTH players (and the glass between them) fit in this
## half whenever possible. It eases with smoothing + velocity look-ahead
## and stays inside the room bounds. It never moves players/gameplay.

@export_group("References")
## Set by SplitScreenRig at runtime (paths are camera-relative there).
@export var target_path: NodePath
@export var partner_path: NodePath

@export_group("Framing")
## The playable room. The camera never shows beyond these bounds.
@export var room_bounds := Rect2(0.0, 0.0, 1152.0, 648.0)
## Zoom when the pair is together.
@export_range(0.5, 3.0, 0.01) var max_zoom := 1.05
## Absolute zoom-out limit when fitting both players into this half.
@export_range(0.2, 2.0, 0.01) var min_zoom := 0.35
## Padding kept around both players when fitting them into the half.
@export var framing_padding := Vector2(150.0, 120.0)
## 0 = centred on own player, 1 = centred on the pair midpoint.
@export_range(0.0, 1.0, 0.05) var partner_bias := 0.45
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
	if _partner != null:
		# Bias from own player toward the pair midpoint so the partner
		# and the glass stay in this half while carrying together.
		var midpoint := (_target.global_position + _partner.global_position) * 0.5
		result = result.lerp(midpoint, partner_bias)
	# Look ahead in the direction of travel so the player doesn't sit on
	# the leading edge of their half. Only CharacterBody2D targets expose
	# `velocity` — a plain Node2D target must not error here.
	var velocity := Vector2.ZERO
	if _target is CharacterBody2D:
		velocity = (_target as CharacterBody2D).velocity
	if velocity != Vector2.ZERO:
		var ahead := velocity * lookahead_time * 0.5
		if ahead.length() > 70.0:
			ahead = ahead.normalized() * 70.0
		result += ahead
	return result


func _desired_zoom() -> float:
	if _partner == null:
		return max_zoom
	# Fit BOTH players (plus padding) inside this half's viewport: zoom
	# out as they separate so partner + glass remain visible for
	# collaboration, stopping at max_zoom when they are close together.
	var a := _target.global_position
	var b := _partner.global_position
	# Coincident players: one deterministic framing (no fit computation
	# that could jitter frame to frame as they overlap).
	if a == b:
		return max_zoom
	var vp := get_viewport_rect().size
	# Unknown/zero viewport (e.g. SubViewport not sized yet at startup):
	# keep max_zoom instead of collapsing to min_zoom, then easing back.
	if vp.x <= 0.0 or vp.y <= 0.0:
		return max_zoom
	var content := Vector2(
		absf(a.x - b.x) + framing_padding.x * 2.0,
		absf(a.y - b.y) + framing_padding.y * 2.0)
	var fit := minf(vp.x / maxf(content.x, 1.0), vp.y / maxf(content.y, 1.0))
	return clampf(fit, min_zoom, max_zoom)


func _clamped_position(candidate: Vector2, zoom_value: float) -> Vector2:
	# NOTE: get_viewport_rect() is this camera's own SubViewport (one half),
	# not the full window — that is exactly what split-screen needs.
	var viewport_size := get_viewport_rect().size
	# Tiny/zero viewport (e.g. SubViewport not sized yet at startup) or a
	# degenerate room: centre on the room rather than clamp against a
	# meaningless range.
	if viewport_size.x <= 0.0 or viewport_size.y <= 0.0 \
			or room_bounds.size.x <= 0.0 or room_bounds.size.y <= 0.0:
		return room_bounds.get_center()
	var half_view := viewport_size * 0.5 / maxf(zoom_value, 0.01)
	var min_position := room_bounds.position + half_view
	var max_position := room_bounds.end - half_view

	var clamped := candidate
	# View wider than the room on this axis: centre on the room.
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
