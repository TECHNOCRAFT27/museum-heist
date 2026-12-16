extends Node
## Round-2 QA smoke: drives a real Museum instance headless and checks the
## mission flow from the player's perspective (exit detection, the CARRYING
## guard on the win, the failure path, and the terminal one-shot guards).
##
## Read-only: no game file is modified. This scene lives under tests/ and is
## run with:
##   godot --headless --path . res://tests/mission_smoke.tscn
## Exit code 0 = every check passed, 1 = at least one failed.

var _pass := 0
var _fail := 0


func _check(label: String, ok: bool, detail: String = "") -> void:
	if ok:
		_pass += 1
	else:
		_fail += 1
	print("%s %s%s" % ["PASS" if ok else "FAIL", label, "" if detail.is_empty() else "  [" + detail + "]"])


func _wait_physics(frames: int) -> void:
	for _i in frames:
		await get_tree().physics_frame


func _spawn_museum() -> Node:
	var level: Node = load("res://scenes/levels/museum.tscn").instantiate()
	add_child(level)
	await get_tree().process_frame
	await get_tree().physics_frame
	return level


func _despawn(level: Node) -> void:
	level.queue_free()
	await get_tree().process_frame
	await get_tree().physics_frame


func _ready() -> void:
	await _win_flow_checks()
	await _fail_flow_checks()
	print("SMOKE_RESULT pass=%d fail=%d" % [_pass, _fail])
	get_tree().quit(1 if _fail > 0 else 0)


## Win path: both players in ExitZone with the glass CARRYING completes once;
## the CARRYING guard is proven by forcing a non-carrying state first.
func _win_flow_checks() -> void:
	var level := await _spawn_museum()
	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	var glass: GlassFrame = level.get_node("Glass")
	var exit_zone: Area2D = level.get_node("ExitZone")
	var mission: MissionController = level.get_node("MissionController")
	var detector: GlassCollisionDetector = level.get_node("GlassCollisionDetector")
	var completed := [0]
	mission.mission_completed.connect(func(_t: float) -> void: completed[0] += 1)

	_check(
		"museum wires Bob/Joe/Glass/ExitZone/MissionController",
		bob != null and joe != null and glass != null and exit_zone != null and mission != null
	)
	_check(
		"ExitZone mask sees the players' layer",
		(exit_zone.collision_mask & bob.collision_layer) != 0 and (exit_zone.collision_mask & joe.collision_layer) != 0,
		"exit_mask=%d bob_layer=%d joe_layer=%d" % [exit_zone.collision_mask, bob.collision_layer, joe.collision_layer]
	)
	_check("glass starts CARRYING", glass.carry_state == GlassFrame.CarryState.CARRYING, GlassFrame.CARRY_STATE_NAMES[glass.carry_state])
	_check("mission starts IN_PROGRESS", mission.status == MissionController.Status.IN_PROGRESS, MissionController.STATUS_NAMES[mission.status])

	# One player alone in the exit must not complete. This pair is a
	# geometry-probe-verified pose: the diagonal glass threads the chamber
	# opening without touching a wall at a legal 3.80 m carry distance.
	bob.global_position = Vector2(992, 70)
	joe.global_position = Vector2(644, 306)
	await _wait_physics(5)
	_check(
		"Bob alone in exit does not complete",
		completed[0] == 0 and mission.status == MissionController.Status.IN_PROGRESS,
		"completed=%d status=%s glass=%s reason=%s hit=%s" % [
			completed[0],
			MissionController.STATUS_NAMES[mission.status],
			GlassFrame.CARRY_STATE_NAMES[glass.carry_state],
			GlassFrame.FAILURE_REASON_NAMES[glass.failure_reason],
			detector.last_hit_name,
		]
	)

	# White-box guard: both players inside, but the glass is NOT carrying.
	# Freeze the glass so its own physics cannot advance the forced state.
	glass.set_physics_process(false)
	glass.carry_state = GlassFrame.CarryState.DROPPED
	bob.global_position = Vector2(700, 100)
	joe.global_position = Vector2(1050, 100)
	await _wait_physics(5)
	_check(
		"both in exit with glass NOT carrying does not complete",
		completed[0] == 0 and mission.status == MissionController.Status.IN_PROGRESS,
		"completed=%d carry=%s status=%s" % [completed[0], GlassFrame.CARRY_STATE_NAMES[glass.carry_state], MissionController.STATUS_NAMES[mission.status]]
	)

	# Restore a real carrying glass: the win must fire (mid-height delivery,
	# which was the old StandD-inside-ExitZone repro).
	glass.carry_state = GlassFrame.CarryState.CARRYING
	glass.set_physics_process(true)
	await _wait_physics(5)
	_check(
		"both in exit with glass CARRYING completes at mid-height",
		completed[0] == 1 and mission.status == MissionController.Status.COMPLETED,
		"completed=%d status=%s glass=%s" % [completed[0], MissionController.STATUS_NAMES[mission.status], GlassFrame.CARRY_STATE_NAMES[glass.carry_state]]
	)

	# Re-entry after completion must not complete twice.
	bob.global_position = Vector2(300, 540)
	await _wait_physics(3)
	bob.global_position = Vector2(700, 100)
	await _wait_physics(5)
	_check("completion fires exactly once on re-entry", completed[0] == 1, "completed=%d" % completed[0])

	await _despawn(level)


## Fail path: a real overstretch breaks the glass, fails the mission once,
## and a later exit entry cannot complete it.
func _fail_flow_checks() -> void:
	var level := await _spawn_museum()
	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	var glass: GlassFrame = level.get_node("Glass")
	var mission: MissionController = level.get_node("MissionController")
	var completed := [0]
	var failed := [0]
	var reason := [""]
	mission.mission_completed.connect(func(_t: float) -> void: completed[0] += 1)
	mission.mission_failed.connect(func(r: String, _t: float) -> void:
		failed[0] += 1
		reason[0] = r
	)

	# Start: 392 px apart (inside the safe band). Push Joe out to 6 m.
	joe.global_position = Vector2(900, 540)
	await _wait_physics(8)
	_check(
		"overstretch fails the mission once",
		failed[0] == 1 and mission.status == MissionController.Status.FAILED,
		"failed=%d status=%s reason=%s" % [failed[0], MissionController.STATUS_NAMES[mission.status], reason[0]]
	)
	_check("failure reason is OVERSTRETCH", reason[0] == "OVERSTRETCH", reason[0])
	_check("glass ends BROKEN", glass.carry_state == GlassFrame.CarryState.BROKEN, GlassFrame.CARRY_STATE_NAMES[glass.carry_state])

	# Entering the exit after the failure must not complete.
	bob.global_position = Vector2(700, 100)
	joe.global_position = Vector2(1050, 100)
	await _wait_physics(6)
	_check(
		"exit entry after failure does not complete",
		completed[0] == 0 and mission.status == MissionController.Status.FAILED,
		"completed=%d status=%s" % [completed[0], MissionController.STATUS_NAMES[mission.status]]
	)

	await _despawn(level)
