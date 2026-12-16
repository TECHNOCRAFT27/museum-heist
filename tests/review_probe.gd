extends Node
## Scout review probe: drives the museum level headless and asserts the
## camera / glass / mission state machines. FAIL lines are suspected bugs.

var _failures := 0


func _check(label: String, ok: bool, detail: String = "") -> void:
	if not ok:
		_failures += 1
	print("%s %s%s" % ["PASS" if ok else "FAIL", label, "" if detail.is_empty() else "  [" + detail + "]"])


func _ready() -> void:
	await _camera_checks()
	await _standalone_rig_checks()
	await _glass_checks()
	await _mission_checks()
	await _misc_checks()
	print("PROBE_RESULT failures=%d" % _failures)
	get_tree().quit(0)


func _spawn_museum() -> Node:
	var level: Node = load("res://scenes/levels/museum.tscn").instantiate()
	add_child(level)
	return level


func _despawn(level: Node) -> void:
	level.queue_free()
	await get_tree().process_frame
	await get_tree().physics_frame


func _camera_checks() -> void:
	var level := _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	var rig: SplitScreenRig = level.get_node("SplitScreenRig")
	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	var shared: Camera2D = level.get_node("SharedCamera")
	var stage: Control = rig.get_node("Stage")
	var bob_container: SubViewportContainer = rig.get_node("Stage/BobContainer")
	var joe_container: SubViewportContainer = rig.get_node("Stage/JoeContainer")
	var bob_vp: SubViewport = rig.get_node("Stage/BobContainer/BobViewport")

	print("INFO root_visible_rect=%s stage_size=%s" % [get_viewport().get_visible_rect().size, stage.size])
	_check("camera: starts shared (players start 392 px apart)", rig.get_camera_mode() == "shared", rig.get_camera_mode())
	_check("camera: Stage hidden at startup in shared mode", not stage.visible, "Stage.visible=%s" % stage.visible)
	_check("camera: shared camera enabled at startup", shared.enabled, "enabled=%s" % shared.enabled)
	_check("camera: Stage visibility matches mode at startup", stage.visible == rig.is_split_screen(), "visible=%s split=%s" % [stage.visible, rig.is_split_screen()])
	_check("camera: hidden stage does not force always-render", bob_vp.render_target_update_mode != SubViewport.UPDATE_ALWAYS, "mode=%s" % bob_vp.render_target_update_mode)
	_check("camera: split camera target resolves", rig.get_node("Stage/BobContainer/BobViewport/BobCamera")._target == bob, "")

	joe.global_position = bob.global_position + Vector2(470, 0)
	await get_tree().process_frame
	_check("camera: stays shared inside hysteresis band (430-510)", rig.get_camera_mode() == "shared", rig.get_camera_mode())

	joe.global_position = bob.global_position + Vector2(520, 0)
	await get_tree().process_frame
	_check("camera: splits past split_distance", rig.get_camera_mode() == "split_vertical", rig.get_camera_mode())
	_check("camera: Stage visible in split", stage.visible)
	_check("camera: shared camera disabled in split", not shared.enabled)
	_check("camera: split half renders when visible", bob_vp.render_target_update_mode != SubViewport.UPDATE_DISABLED, "mode=%s" % bob_vp.render_target_update_mode)
	print("INFO vertical bob_rect=%s joe_rect=%s vp=%s" % [bob_container.get_rect(), joe_container.get_rect(), bob_vp.size])
	_check("camera: halves laid out in split", bob_container.size.x > 0.0 and joe_container.size.x > 0.0, "bob=%s joe=%s" % [bob_container.size, joe_container.size])
	_check("camera: divider laid out in split", rig.get_node("Stage/Divider").size.x > 0.0, "divider=%s" % rig.get_node("Stage/Divider").size)

	joe.global_position = bob.global_position + Vector2(470, 0)
	await get_tree().process_frame
	_check("camera: stays split inside hysteresis band", rig.get_camera_mode() == "split_vertical", rig.get_camera_mode())

	joe.global_position = bob.global_position + Vector2(100, 800)
	await get_tree().process_frame
	_check("camera: flips to stacked when vertical separation dominates", rig.get_camera_mode() == "split_horizontal", rig.get_camera_mode())
	print("INFO horizontal bob_rect=%s joe_rect=%s vp=%s stage=%s" % [bob_container.get_rect(), joe_container.get_rect(), bob_vp.size, stage.size])
	_check("camera: stacked halves do not overlap", bob_container.get_rect().end.y <= joe_container.get_rect().position.y, "bob=%s joe=%s" % [bob_container.get_rect(), joe_container.get_rect()])
	_check("camera: stacked halves + divider fill the stage", is_equal_approx(bob_container.size.y + joe_container.size.y + 4.0, stage.size.y), "sum=%.1f stage=%.1f" % [bob_container.size.y + joe_container.size.y + 4.0, stage.size.y])

	joe.global_position = bob.global_position + Vector2(420, 0)
	await get_tree().process_frame
	_check("camera: merges at <= merge_distance", rig.get_camera_mode() == "shared", rig.get_camera_mode())
	_check("camera: Stage hidden after merge", not stage.visible)
	_check("camera: shared camera re-enabled after merge", shared.enabled)

	joe.global_position = bob.global_position + Vector2(600, 0)
	await get_tree().process_frame
	_check("camera: splits again", rig.get_camera_mode() != "shared", rig.get_camera_mode())

	var press := InputEventKey.new()
	press.keycode = KEY_TAB
	press.physical_keycode = KEY_TAB
	press.pressed = true
	Input.parse_input_event(press)
	await get_tree().process_frame
	await get_tree().process_frame
	_check("camera: Tab reaches rig while split (auto off)", not rig.is_auto_mode(), "auto=%s" % rig.is_auto_mode())
	_check("camera: auto off forces shared", rig.get_camera_mode() == "shared", rig.get_camera_mode())

	var release := InputEventKey.new()
	release.keycode = KEY_TAB
	release.physical_keycode = KEY_TAB
	release.pressed = false
	Input.parse_input_event(release)
	await get_tree().process_frame
	await _despawn(level)


func _standalone_rig_checks() -> void:
	var host := Node2D.new()
	add_child(host)
	var bob := Node2D.new()
	bob.name = "Bob"
	bob.position = Vector2(100, 100)
	host.add_child(bob)
	var joe := Node2D.new()
	joe.name = "Joe"
	joe.position = Vector2(200, 100)
	host.add_child(joe)
	var rig: SplitScreenRig = load("res://scenes/camera/split_screen_rig.tscn").instantiate()
	host.add_child(rig)
	await get_tree().process_frame
	await get_tree().physics_frame
	var stage: Control = rig.get_node("Stage")
	_check("rig(no shared cam): starts split because merging is impossible", rig.get_camera_mode() != "shared", rig.get_camera_mode())
	_check("rig(no shared cam): Stage visible at startup", stage.visible, "Stage.visible=%s" % stage.visible)
	var bob_cam: Camera2D = rig.get_node("Stage/BobContainer/BobViewport/BobCamera")
	_check("rig(no shared cam): split half has a current camera", bob_cam.get_viewport().get_camera_2d() == bob_cam, str(bob_cam.get_viewport().get_camera_2d()))
	_check("rig(no shared cam): split camera target resolves", bob_cam._target == bob, str(bob_cam._target))
	var probe_pos: Vector2 = bob_cam._desired_position()
	_check("rig(no shared cam): desired position follows a plain Node2D target", probe_pos == bob.position.lerp((bob.position + joe.position) * 0.5, 0.45), str(probe_pos))
	host.queue_free()
	await get_tree().process_frame


func _glass_checks() -> void:
	# Environment failure: one-shot emission, no double failure, no double mission fail.
	var level := _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	var glass: GlassFrame = level.get_node("Glass")
	var mission: MissionController = level.get_node("MissionController")
	var fail_events := [0]
	var mission_fail_events := [0]
	glass.failure.connect(func(_r: int, _g: float, _d: float, _p: Vector2) -> void: fail_events[0] += 1)
	mission.mission_failed.connect(func(_reason: String, _elapsed: float) -> void: mission_fail_events[0] += 1)

	glass.report_environment_collision()
	glass.report_environment_collision()
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("glass: environment collision emits failure exactly once", fail_events[0] == 1, "events=%d" % fail_events[0])
	_check("glass: failure_count == 1 after double report", glass.failure_count == 1, "count=%d" % glass.failure_count)
	_check("glass: reaches BROKEN after the failure phase", glass.carry_state == GlassFrame.CarryState.BROKEN, GlassFrame.CARRY_STATE_NAMES[glass.carry_state])
	_check("mission: failed exactly once for environment break", mission_fail_events[0] == 1, "events=%d" % mission_fail_events[0])
	glass.report_environment_collision()
	await get_tree().physics_frame
	_check("glass: no re-emission after BROKEN", fail_events[0] == 1 and glass.failure_count == 1)
	_check("mission: no second failure event", mission_fail_events[0] == 1)
	await _despawn(level)

	# Overstretch failure: exactly one failure and it is terminal.
	# Mute the environment detector so only the gap path can fire.
	level = _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	glass = level.get_node("Glass")
	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	glass._collision_detector = null
	var stretch_events := [0]
	glass.failure.connect(func(_r: int, _g: float, _d: float, _p: Vector2) -> void: stretch_events[0] += 1)
	joe.global_position = bob.global_position + Vector2(800, 0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("glass: overstretch emits failure once", stretch_events[0] == 1, "events=%d" % stretch_events[0])
	_check("glass: overstretch reason recorded", glass.failure_reason == GlassFrame.FailureReason.OVERSTRETCH, GlassFrame.FAILURE_REASON_NAMES[glass.failure_reason])
	joe.global_position = bob.global_position + Vector2(400, 0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("glass: no second failure after moving back", stretch_events[0] == 1 and glass.failure_count == 1, "events=%d count=%d" % [stretch_events[0], glass.failure_count])
	await _despawn(level)

	# Compression failure on a fresh glass.
	level = _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	glass = level.get_node("Glass")
	bob = level.get_node("Bob")
	joe = level.get_node("Joe")
	glass._collision_detector = null
	joe.global_position = bob.global_position + Vector2(100, 0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("glass: compression reason recorded", glass.failure_reason == GlassFrame.FailureReason.COMPRESS, GlassFrame.FAILURE_REASON_NAMES[glass.failure_reason])
	await _despawn(level)


func _mission_checks() -> void:
	var level := _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	var mission: MissionController = level.get_node("MissionController")
	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	var detector: GlassCollisionDetector = level.get_node("GlassCollisionDetector")
	var glass: GlassFrame = level.get_node("Glass")
	var completed := [0]
	var failed := [0]
	mission.mission_completed.connect(func(_elapsed: float) -> void: completed[0] += 1)
	mission.mission_failed.connect(func(_reason: String, _elapsed: float) -> void: failed[0] += 1)

	# Isolate objective logic from environment collision.
	glass._collision_detector = null
	bob.global_position = Vector2(700, 100)
	joe.global_position = Vector2(1090, 100)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("mission: completes once when both players are in the exit", completed[0] == 1, "completed=%d" % completed[0])
	_check("mission: status COMPLETED", mission.status == MissionController.Status.COMPLETED, MissionController.STATUS_NAMES[mission.status])

	# Leaving the exit after completion must not fail the mission (terminal guard).
	bob.global_position = Vector2(300, 540)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("mission: no failure after completion even though glass broke", failed[0] == 0, "failed=%d glass=%s" % [failed[0], GlassFrame.CARRY_STATE_NAMES[glass.carry_state]])
	_check("mission: exit flags update after leaving", mission.bob_in_exit == false, "bob_in_exit=%s" % mission.bob_in_exit)
	bob.global_position = Vector2(700, 100)
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("mission: no second completion on re-entry", completed[0] == 1, "completed=%d" % completed[0])
	await _despawn(level)

	# Delivery path with the detector ACTIVE: what breaks the glass on the way in?
	level = _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	mission = level.get_node("MissionController")
	bob = level.get_node("Bob")
	joe = level.get_node("Joe")
	detector = level.get_node("GlassCollisionDetector")
	glass = level.get_node("Glass")
	bob.global_position = Vector2(700, 100)
	joe.global_position = Vector2(1090, 100)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("mission(detector on): carrying into the exit is not broken by scenery", glass.carry_state == GlassFrame.CarryState.CARRYING, "glass=%s reason=%s hit=%s mission=%s" % [
		GlassFrame.CARRY_STATE_NAMES[glass.carry_state],
		GlassFrame.FAILURE_REASON_NAMES[glass.failure_reason],
		detector.last_hit_name,
		MissionController.STATUS_NAMES[mission.status],
	])
	await _despawn(level)

	# Same delivery but above the chamber stand: proves the win is reachable,
	# only not on the natural mid-height line.
	level = _spawn_museum()
	await get_tree().process_frame
	await get_tree().physics_frame
	mission = level.get_node("MissionController")
	bob = level.get_node("Bob")
	joe = level.get_node("Joe")
	glass = level.get_node("Glass")
	var completed_above := [0]
	mission.mission_completed.connect(func(_elapsed: float) -> void: completed_above[0] += 1)
	bob.global_position = Vector2(700, 60)
	joe.global_position = Vector2(1090, 60)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check("mission(detector on): delivery above the stand completes", completed_above[0] == 1, "completed=%d glass=%s mission=%s" % [
		completed_above[0],
		GlassFrame.CARRY_STATE_NAMES[glass.carry_state],
		MissionController.STATUS_NAMES[mission.status],
	])
	await _despawn(level)


func _misc_checks() -> void:
	# Players that START inside the exit zone: does the Area2D report them?
	var level: Node = load("res://scenes/levels/museum.tscn").instantiate()
	level.get_node("Bob").position = Vector2(700, 100)
	level.get_node("Joe").position = Vector2(1090, 100)
	add_child(level)
	await get_tree().process_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	var mission: MissionController = level.get_node("MissionController")
	_check("misc: players spawned inside the exit are detected", mission.bob_in_exit and mission.joe_in_exit, "bob=%s joe=%s" % [mission.bob_in_exit, mission.joe_in_exit])
	level.queue_free()
	await get_tree().process_frame

	# Empty NodePath semantics used by SplitPlayerCamera._resolve_targets.
	var cam: SplitPlayerCamera = load("res://scripts/camera/split_player_camera.gd").new()
	add_child(cam)
	var empty_resolve: Node = cam.get_node_or_null(NodePath(""))
	_check("misc: get_node_or_null(empty) does not resolve to self", empty_resolve != cam, str(empty_resolve))
	cam.queue_free()
	await get_tree().process_frame
