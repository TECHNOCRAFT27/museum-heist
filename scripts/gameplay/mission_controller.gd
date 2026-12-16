class_name MissionController
extends Node
## Checkpoint 4 objective logic.
## Kept separate from player movement and glass attachment/failure logic.

enum Status { IN_PROGRESS, COMPLETED, FAILED }

const STATUS_NAMES := ["IN_PROGRESS", "COMPLETED", "FAILED"]

signal mission_completed(elapsed_seconds: float)
signal mission_failed(reason: String, elapsed_seconds: float)

@export_group("References")
@export var bob_path: NodePath = ^"../Bob"
@export var joe_path: NodePath = ^"../Joe"
@export var exit_area_path: NodePath = ^"../ExitZone"
@export var glass_path: NodePath = ^"../Glass"

var status: Status = Status.IN_PROGRESS
var elapsed_seconds := 0.0
var bob_in_exit := false
var joe_in_exit := false

var _bob: Node2D
var _joe: Node2D
var _exit_area: Area2D
var _glass: GlassFrame
var _terminal_event_emitted := false


func _ready() -> void:
	_bob = get_node_or_null(bob_path) as Node2D
	_joe = get_node_or_null(joe_path) as Node2D
	_exit_area = get_node_or_null(exit_area_path) as Area2D
	_glass = get_node_or_null(glass_path) as GlassFrame
	if _bob == null or _joe == null or _exit_area == null or _glass == null:
		push_error("MissionController: could not resolve required nodes")
		set_physics_process(false)
		return
	_exit_area.body_entered.connect(_on_exit_body_entered)
	_exit_area.body_exited.connect(_on_exit_body_exited)
	_glass.carry_state_changed.connect(_on_carry_state_changed)
	if _glass.carry_state == GlassFrame.CarryState.BROKEN:
		_fail(_glass_failure_text())
	else:
		_check_win()


func _physics_process(delta: float) -> void:
	if status != Status.IN_PROGRESS:
		return
	elapsed_seconds += delta
	_check_win()


func _on_exit_body_entered(body: Node2D) -> void:
	if body == _bob:
		bob_in_exit = true
	elif body == _joe:
		joe_in_exit = true
	else:
		return
	# Keep the occupancy flags accurate for the HUD/debug view even after a
	# terminal result. _check_win() owns the IN_PROGRESS guard, so re-entry
	# cannot emit a second completion.
	if status == Status.IN_PROGRESS:
		_check_win()


func _on_exit_body_exited(body: Node2D) -> void:
	if body == _bob:
		bob_in_exit = false
	elif body == _joe:
		joe_in_exit = false


func _on_carry_state_changed(new_state: int, _old_state: int) -> void:
	if new_state == GlassFrame.CarryState.BROKEN:
		_fail(_glass_failure_text())


func _check_win() -> void:
	if status != Status.IN_PROGRESS:
		return
	if not bob_in_exit or not joe_in_exit:
		return
	if _glass.carry_state != GlassFrame.CarryState.CARRYING:
		return
	_complete()


func _complete() -> void:
	if _terminal_event_emitted:
		return
	_terminal_event_emitted = true
	status = Status.COMPLETED
	mission_completed.emit(elapsed_seconds)


func _fail(reason: String) -> void:
	if _terminal_event_emitted:
		return
	_terminal_event_emitted = true
	status = Status.FAILED
	mission_failed.emit(reason, elapsed_seconds)


## Uses the recorded GlassFrame reason so the result screen can be specific.
func _glass_failure_text() -> String:
	if _glass == null:
		return "GLASS_BROKEN"
	var index := int(_glass.failure_reason)
	var names: Array = GlassFrame.FAILURE_REASON_NAMES
	if index >= 0 and index < names.size():
		return String(names[index])
	return "GLASS_BROKEN"


func get_debug_state() -> Dictionary:
	return {
		"status": STATUS_NAMES[status],
		"elapsed_seconds": elapsed_seconds,
		"bob_in_exit": bob_in_exit,
		"joe_in_exit": joe_in_exit,
	}
