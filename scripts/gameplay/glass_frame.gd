class_name GlassFrame
extends Node2D
## Two-player glass carrier.
## Checkpoint 2: pure follower + measurement (no player movement).
## Checkpoint 3: failure state machine. The players are NEVER moved or corrected.
## A gap outside tolerance breaks the glass exactly once; carrying then stops.

enum CarryState { CARRYING, OVERSTRETCHED, COMPRESSED, DROPPED, BROKEN }
## ENVIRONMENT is appended so the Checkpoint 3 numeric values stay stable.
enum FailureReason { NONE, OVERSTRETCH, COMPRESS, ENVIRONMENT }

const CARRY_STATE_NAMES := ["CARRYING", "OVERSTRETCHED", "COMPRESSED", "DROPPED", "BROKEN"]
const FAILURE_REASON_NAMES := ["NONE", "OVERSTRETCH", "COMPRESS", "ENVIRONMENT"]
const FAILURE_PHASE_FRAMES := 1
const FAILURE_EPSILON := 0.0001

signal state_changed(state: int, distance_m: float)
## Fired exactly once when the glass fails. reason says which way it failed.
signal failure(reason: FailureReason, gap_m: float, distance_m: float, at_position: Vector2)
signal carry_state_changed(new_state: CarryState, old_state: CarryState)

enum DistanceState { TOO_CLOSE, SAFE, TOO_FAR }

const STATE_NAMES := ["TOO_CLOSE", "SAFE", "TOO_FAR"]
const STATE_COLORS := {
	DistanceState.TOO_CLOSE: Color(0.95, 0.85, 0.20),  # yellow
	DistanceState.SAFE: Color(0.20, 0.90, 0.40),       # green
	DistanceState.TOO_FAR: Color(0.95, 0.25, 0.25),    # red
}

@export_group("References")
@export var bob_path: NodePath = ^"../Bob"
@export var joe_path: NodePath = ^"../Joe"

@export_group("Geometry")
## How far in from each player centre the glass is held (player radius = 20 px).
@export var grip_offset: float = 20.0
## Glass thickness in pixels.
@export var panel_width: float = 16.0

@export_group("Distance (metres)")
## 1 metre = 100 pixels. Room is then 11.52 x 6.48 m, players 0.40 m wide.
@export var pixels_per_meter: float = 100.0
@export var min_distance_m: float = 3.0
@export var target_distance_m: float = 4.0
@export var max_distance_m: float = 5.0

@export_group("Failure tolerance")
## gap = current glass span - target span, in metres.
## gap > +positive_tolerance_m  -> OVERSTRETCHED
## gap < -negative_tolerance_m  -> COMPRESSED
## Defaults match the existing 3-5 m distance band (target 4 m +/- 1 m).
@export var positive_tolerance_m: float = 1.0
@export var negative_tolerance_m: float = 1.0

@export_group("Stress feedback")
## Colour the glass tints toward as |gap| approaches the tolerance.
@export var stress_tint: Color = Color(1.0, 0.3, 0.12, 1.0)
## Maximum rattle offset of the glass slab at the tolerance edge, in pixels.
@export var stress_shake_px: float = 2.5
## Rattle speed in radians per second.
@export var stress_shake_speed: float = 46.0

@export_group("Environment collision")
## Optional by design. Older regression scenes have no detector and stay unchanged.
@export var collision_detector_path: NodePath = ^"../GlassCollisionDetector"

var distance_m := 0.0
var distance_state := DistanceState.SAFE
## gap_m and difference_from_target_m are the same number. The old name stays
## so anything written against Checkpoint 2 keeps working.
var gap_m := 0.0
var difference_from_target_m := 0.0
var bob_hold_point := Vector2.ZERO
var joe_hold_point := Vector2.ZERO
var glass_rotation := 0.0
var midpoint := Vector2.ZERO

var carry_state := CarryState.CARRYING
var failure_reason := FailureReason.NONE
var failure_gap_m := 0.0
var failure_distance_m := 0.0
var failure_position := Vector2.ZERO
var failure_count := 0

var _failure_emitted := false
var _failure_phase_frames_left := 0
var _stress := 0.0
var _stress_time := 0.0

var _bob: Node2D
var _joe: Node2D
var _collision_detector: Node

@onready var _panel: Sprite2D = $Panel
@onready var _outline: Line2D = $Outline
@onready var _bob_hold: Marker2D = $BobHoldPoint
@onready var _joe_hold: Marker2D = $JoeHoldPoint
@onready var _bob_grip: Polygon2D = $BobHoldPoint/Grip
@onready var _joe_grip: Polygon2D = $JoeHoldPoint/Grip
@onready var _readout: Label = $CanvasLayer/ReadoutPanel/Readout


func _ready() -> void:
	# Run after both players so we always read the positions of this tick.
	process_physics_priority = 1

	_bob = get_node_or_null(bob_path) as Node2D
	_joe = get_node_or_null(joe_path) as Node2D
	if _bob == null or _joe == null:
		push_error("GlassFrame: cannot resolve players (bob_path=%s, joe_path=%s)" % [bob_path, joe_path])
		visible = false
		set_physics_process(false)
		return

	# Optional: museum has a detector; playground/test regression scenes do not.
	_collision_detector = get_node_or_null(collision_detector_path)
	GameTuning.settings_changed.connect(_apply_tuning)
	_apply_tuning(GameTuning.values)
	_update_glass()


func _apply_tuning(values: Dictionary) -> void:
	target_distance_m = maxf(0.0, float(values.get("target_distance_m", target_distance_m)))
	positive_tolerance_m = maxf(0.0, float(values.get("glass_tolerance_m", positive_tolerance_m)))
	negative_tolerance_m = positive_tolerance_m
	min_distance_m = maxf(0.0, target_distance_m - negative_tolerance_m)
	max_distance_m = target_distance_m + positive_tolerance_m


func _physics_process(delta: float) -> void:
	match carry_state:
		CarryState.CARRYING:
			_update_glass()
			_update_stress(delta)
			# Environment contact wins over a same-tick gap failure, so the
			# recorded reason names the physical obstacle that hit the glass.
			if _check_environment_collision():
				return
			_check_failure()
		CarryState.OVERSTRETCHED, CarryState.COMPRESSED:
			_advance_failure_phase(CarryState.DROPPED)
		CarryState.DROPPED:
			_advance_failure_phase(CarryState.BROKEN)
		CarryState.BROKEN:
			# Terminal state. No monitoring, no follow, no repeated events.
			pass


func _update_glass() -> void:
	var bob_pos := _bob.global_position
	var joe_pos := _joe.global_position
	var to_joe := joe_pos - bob_pos
	var player_distance := to_joe.length()

	# Direction Bob -> Joe. If they occupy the same point, keep the last angle.
	var axis := Vector2.RIGHT.rotated(glass_rotation)
	if player_distance > 0.0001:
		axis = to_joe / player_distance

	midpoint = (bob_pos + joe_pos) * 0.5

	# Hold points stop at the players' body edges, clamped so they can never invert.
	var half := maxf(player_distance - 2.0 * grip_offset, 0.0) * 0.5
	var hold_distance := half * 2.0

	glass_rotation = axis.angle()
	global_position = midpoint
	global_rotation = glass_rotation

	bob_hold_point = midpoint - axis * half
	joe_hold_point = midpoint + axis * half
	_bob_hold.position = Vector2(-half, 0.0)
	_joe_hold.position = Vector2(half, 0.0)

	_set_panel_geometry(half)

	distance_m = hold_distance / pixels_per_meter
	gap_m = distance_m - target_distance_m
	difference_from_target_m = gap_m
	_update_state()


func _set_panel_geometry(half: float) -> void:
	var w := panel_width * 0.5
	# The glass sprite's grip diamonds sit at +/-100 px in texture space, so
	# scaling x by half/100 keeps them exactly under the hold markers.
	_panel.scale.x = half / 100.0
	# Repeat the first point so the outline closes without relying on Line2D.closed.
	_outline.points = PackedVector2Array([
		Vector2(-half, -w),
		Vector2(half, -w),
		Vector2(half, w),
		Vector2(-half, w),
		Vector2(-half, -w),
	])


func _update_state() -> void:
	var next_state := DistanceState.SAFE
	if distance_m < min_distance_m:
		next_state = DistanceState.TOO_CLOSE
	elif distance_m > max_distance_m:
		next_state = DistanceState.TOO_FAR

	var changed := next_state != distance_state
	distance_state = next_state

	var colour: Color = STATE_COLORS[distance_state]
	_outline.default_color = Color(colour.r, colour.g, colour.b, 0.95)
	_bob_grip.color = colour
	_joe_grip.color = colour
	_readout.add_theme_color_override("font_color", colour)

	var sign_text := "+" if gap_m >= 0.0 else ""
	_readout.text = "GLASS  %.2f m   %s   gap %s%.2f m vs %.1f m target" % [
		distance_m,
		STATE_NAMES[distance_state],
		sign_text,
		gap_m,
		target_distance_m,
	]

	if changed:
		state_changed.emit(distance_state, distance_m)


## Visual-only feedback: as |gap| closes on the tolerance the glass tints
## toward the danger colour and rattles harder. It never moves the players,
## the hold points or the collision footprint.
func _update_stress(delta: float) -> void:
	var tolerance := maxf(positive_tolerance_m if gap_m >= 0.0 else negative_tolerance_m, 0.0001)
	_stress = clampf(absf(gap_m) / tolerance, 0.0, 1.0)
	_stress_time += delta * (1.0 + _stress * 2.0)
	var eased := _stress * _stress

	var base: Color = STATE_COLORS[distance_state]
	var hot := base.lerp(stress_tint, eased * 0.85)
	_outline.default_color = Color(hot.r, hot.g, hot.b, 0.95)
	_bob_grip.color = hot
	_joe_grip.color = hot
	_readout.add_theme_color_override("font_color", hot)
	_panel.modulate = Color(1.0, 1.0 - eased * 0.25, 1.0 - eased * 0.30, 1.0)

	var amplitude := stress_shake_px * eased
	var shake := Vector2(
		sin(_stress_time * stress_shake_speed) + 0.45 * sin(_stress_time * stress_shake_speed * 2.3 + 1.7),
		cos(_stress_time * stress_shake_speed * 0.87 + 0.6) + 0.45 * cos(_stress_time * stress_shake_speed * 1.9)
	) * amplitude * 0.5
	_panel.position = shake
	_outline.position = shake


func _check_environment_collision() -> bool:
	if _collision_detector == null:
		return false
	if not _collision_detector.has_method("has_environment_overlap"):
		return false
	if not bool(_collision_detector.call("has_environment_overlap")):
		return false
	report_environment_collision()
	return true


## Public entry point for the museum detector and for deterministic tests.
## It reuses the same one-shot failure phase chain as overstretch/compression.
func report_environment_collision() -> void:
	# Environment contact skips the stretch/compression phase and enters DROPPED.
	# The shared DROPPED -> BROKEN tail is unchanged.
	_begin_failure(FailureReason.ENVIRONMENT, CarryState.DROPPED, gap_m, distance_m, global_position)


func _check_failure() -> void:
	if _failure_emitted:
		return

	var pos_tol := maxf(positive_tolerance_m, 0.0)
	var neg_tol := maxf(negative_tolerance_m, 0.0)
	var cause := FailureReason.NONE
	if gap_m > pos_tol + FAILURE_EPSILON:
		cause = FailureReason.OVERSTRETCH
	elif gap_m < -neg_tol - FAILURE_EPSILON:
		cause = FailureReason.COMPRESS

	if cause == FailureReason.NONE:
		return

	var cause_state := CarryState.COMPRESSED if cause == FailureReason.COMPRESS else CarryState.OVERSTRETCHED
	_begin_failure(cause, cause_state, gap_m, distance_m, global_position)


func _begin_failure(
	reason: FailureReason,
	cause_state: CarryState,
	gap: float,
	distance: float,
	at_position: Vector2
) -> bool:
	if _failure_emitted:
		return false

	failure_reason = reason
	failure_gap_m = gap
	failure_distance_m = distance
	failure_position = at_position
	_failure_emitted = true
	failure_count += 1
	_failure_phase_frames_left = FAILURE_PHASE_FRAMES

	_set_carry_state(cause_state)
	failure.emit(reason, gap, distance, at_position)
	return true


func _advance_failure_phase(next_state: CarryState) -> void:
	_failure_phase_frames_left -= 1
	if _failure_phase_frames_left > 0:
		return

	_failure_phase_frames_left = FAILURE_PHASE_FRAMES
	_set_carry_state(next_state)
	if next_state == CarryState.BROKEN:
		_apply_broken_visual()
		set_physics_process(false)


func _set_carry_state(new_state: CarryState) -> void:
	if new_state == carry_state:
		return
	var old_state := carry_state
	carry_state = new_state
	carry_state_changed.emit(new_state, old_state)


func _apply_broken_visual() -> void:
	# Ghost the baked-colour glass sprite; the outline, grips and readout
	# below carry the failure colour.
	_panel.position = Vector2.ZERO
	_outline.position = Vector2.ZERO
	_panel.modulate = Color(0.6, 0.6, 0.65, 0.45)
	_outline.default_color = Color(0.85, 0.28, 0.28, 0.55)
	_bob_grip.color = Color(0.55, 0.55, 0.60, 0.8)
	_joe_grip.color = Color(0.55, 0.55, 0.60, 0.8)
	_readout.add_theme_color_override("font_color", Color(0.95, 0.35, 0.35, 1.0))

	var reason_text := "OVERSTRETCHED"
	match failure_reason:
		FailureReason.COMPRESS:
			reason_text = "COMPRESSED"
		FailureReason.ENVIRONMENT:
			reason_text = "ENVIRONMENT"
	var sign_text := "+" if failure_gap_m >= 0.0 else ""
	_readout.text = "GLASS BROKEN - %s   %.2f m   gap %s%.2f m" % [
		reason_text,
		failure_distance_m,
		sign_text,
		failure_gap_m,
	]


## Geometry used by the environment detector. It never moves players or bodies.
func get_collision_footprint() -> Dictionary:
	var player_distance := _bob.global_position.distance_to(_joe.global_position)
	var half := maxf(player_distance - 2.0 * grip_offset, 0.0) * 0.5
	return {
		"size": Vector2(half * 2.0, panel_width),
		"transform": Transform2D(glass_rotation, global_position),
		"half_length": half,
	}


func get_debug_state() -> Dictionary:
	return {
		"distance_m": distance_m,
		"state": STATE_NAMES[distance_state],
		"difference_from_target_m": difference_from_target_m,
		"gap_m": gap_m,
		"bob_hold_point": bob_hold_point,
		"joe_hold_point": joe_hold_point,
		"midpoint": midpoint,
		"rotation": glass_rotation,
		"player_distance_px": _bob.global_position.distance_to(_joe.global_position),
		"carry_state": CARRY_STATE_NAMES[carry_state],
		"failure_reason": FAILURE_REASON_NAMES[failure_reason],
		"failure_count": failure_count,
		"failure_gap_m": failure_gap_m,
		"failure_distance_m": failure_distance_m,
		"failure_position": failure_position,
		"collision_detector_available": _collision_detector != null,
		"stress": _stress,
	}
