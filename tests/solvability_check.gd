extends Node
## Museum solvability check (Sentinel QA). Read-only: it instantiates the real
## museum scene to read its walls, exit and start positions, then analyses a
## grid in pure code. No game file is modified.
##
## Two independent checks per carry span (player-center distance):
##   A) CONSERVATIVE CORRIDOR CHECK (the classic expansion model): walls are
##      expanded by the glass half-length (+ half thickness), the grid is
##      marked blocked, and each player's start BFSes to the ExitZone.
##      PASS is strong evidence of solvability; FAIL is INCONCLUSIVE because
##      the model treats the glass as an omnidirectional disc, while the real
##      glass is a thin segment.
##   B) EXACT RIGID-PAIR POSE CHECK: BFS over (player A cell, orientation)
##      with B = A + span*dir. A state is valid only when both player circles
##      and the 16 px glass rectangle (hold point to hold point) are clear of
##      every wall collider. Goal: both player circles overlap the ExitZone,
##      matching the Area2D detection rule. This one answers "can the pair
##      actually thread the level at this span" up to the grid resolution.
##
## Run: godot --headless --path . res://tests/solvability_check.tscn
## Exit code: 0 when check B passes at every span, 1 otherwise.

const CELL := 8.0            ## grid resolution in pixels
const ANGLE_STEPS := 24      ## orientation resolution for check B (15 degrees)
const SEED_RADIUS := 80.0    ## start states allowed this far around each player start


func _ready() -> void:
	var data := await _read_museum()
	if data.is_empty():
		get_tree().quit(1)
		return
	var failures := 0
	for span: float in data["spans"]:
		var corridor := _check_corridor(data, span)
		var pair := _check_pair(data, span)
		print("SPAN %.0f  A_corridor=%s  B_pair=%s" % [span, "PASS" if corridor["pass"] else "FAIL", "PASS" if pair["pass"] else "FAIL"])
		if not corridor["pass"]:
			print("  A detail: %s" % corridor["detail"])
		if not pair["pass"]:
			failures += 1
			print("  B detail: %s" % pair["detail"])
	print("SOLVABILITY_RESULT failures=%d spans=%s" % [failures, str(data["spans"])])
	get_tree().quit(0 if failures == 0 else 1)


# --- museum data ----------------------------------------------------------

func _read_museum() -> Dictionary:
	var level: Node = load("res://scenes/levels/museum.tscn").instantiate()
	add_child(level)
	await get_tree().physics_frame

	var walls: Array[Rect2] = []
	var walls_node: Node = level.get_node_or_null("Walls")
	if walls_node == null:
		push_error("solvability: museum has no Walls node")
		level.queue_free()
		return {}
	for child: Node in walls_node.get_children():
		if child is CollisionShape2D:
			var cs: CollisionShape2D = child
			if cs.shape == null:
				continue
			if not is_zero_approx(cs.global_rotation):
				push_warning("solvability: rotated wall shape %s is treated as unrotated" % cs.name)
			var local_rect: Rect2 = cs.shape.get_rect()
			walls.append(Rect2(cs.global_position + local_rect.position, local_rect.size))

	var exit_zone: Area2D = level.get_node("ExitZone")
	var exit_shape: CollisionShape2D = exit_zone.get_node("Shape")
	var exit_local: Rect2 = exit_shape.shape.get_rect()
	var exit_rect := Rect2(exit_zone.global_position + exit_local.position, exit_local.size)

	var bob: Node2D = level.get_node("Bob")
	var joe: Node2D = level.get_node("Joe")
	var glass: GlassFrame = level.get_node("Glass")
	var grip := glass.grip_offset
	var spans: Array[float] = []
	for metres: float in [glass.min_distance_m, glass.target_distance_m, glass.max_distance_m]:
		spans.append(metres * glass.pixels_per_meter + 2.0 * grip)

	var room := walls[0]
	for r: Rect2 in walls:
		room = room.merge(r)

	var data := {
		"walls": walls,
		"room": room,
		"exit": exit_rect,
		"bob_start": bob.global_position,
		"joe_start": joe.global_position,
		"spans": spans,
		"player_radius": 20.0,
		"glass_half_thickness": glass.panel_width * 0.5,
		"grip_offset": grip,
	}
	print("MUSEUM walls=%d room=%s exit=%s bob_start=%s joe_start=%s spans=%s" % [
		walls.size(), room, exit_rect, data["bob_start"], data["joe_start"], spans,
	])
	level.queue_free()
	await get_tree().process_frame
	return data


# --- check A: conservative corridor model ---------------------------------

func _check_corridor(data: Dictionary, span: float) -> Dictionary:
	var room: Rect2 = data["room"]
	var exit: Rect2 = data["exit"]
	var half_length := (span - 2.0 * float(data["grip_offset"])) * 0.5 + float(data["glass_half_thickness"])
	var nx := int(ceil(room.size.x / CELL))
	var ny := int(ceil(room.size.y / CELL))
	var blocked := PackedByteArray()
	blocked.resize(nx * ny)

	# Rasterise every wall inflated by the glass half-length.
	for wall: Rect2 in data["walls"]:
		var inflated := wall.grow(half_length)
		var x0 := clampi(int(floor((inflated.position.x - room.position.x) / CELL)), 0, nx - 1)
		var y0 := clampi(int(floor((inflated.position.y - room.position.y) / CELL)), 0, ny - 1)
		var x1 := clampi(int(ceil((inflated.end.x - room.position.x) / CELL)), 0, nx - 1)
		var y1 := clampi(int(ceil((inflated.end.y - room.position.y) / CELL)), 0, ny - 1)
		for cy in range(y0, y1 + 1):
			for cx in range(x0, x1 + 1):
				blocked[cy * nx + cx] = 1

	var reports: Array[String] = []
	var ok := true
	for who: String in ["Bob", "Joe"]:
		var start: Vector2 = data["bob_start"] if who == "Bob" else data["joe_start"]
		var start_cell := _cell_index(start, room, nx, ny)
		if start_cell < 0 or blocked[start_cell] == 1:
			ok = false
			reports.append("%s start %s is blocked (needs %.0f px clearance, has %.0f px)" % [
				who, start, half_length, _clearance(start, data["walls"]),
			])
			continue
		var reached := _bfs_corridor(blocked, nx, ny, room, start_cell, exit)
		if reached["found"]:
			reports.append("%s reaches exit" % who)
		else:
			ok = false
			var near: Vector2 = reached["nearest"]
			reports.append("%s cannot reach exit: nearest reachable %s, %.0f px from exit, clearance %.0f px < %.0f px required" % [
				who, near, _rect_distance(near, exit), _clearance(near, data["walls"]), half_length,
			])
	return {"pass": ok, "detail": "; ".join(reports)}


func _bfs_corridor(blocked: PackedByteArray, nx: int, ny: int, room: Rect2, start_cell: int, exit: Rect2) -> Dictionary:
	var visited := PackedByteArray()
	visited.resize(nx * ny)
	var queue: Array[int] = [start_cell]
	visited[start_cell] = 1
	var head := 0
	var nearest := _cell_center(start_cell, nx, room)
	var nearest_dist := _rect_distance(nearest, exit)
	while head < queue.size():
		var cell: int = queue[head]
		head += 1
		var center := _cell_center(cell, nx, room)
		var d := _rect_distance(center, exit)
		if d < nearest_dist:
			nearest_dist = d
			nearest = center
		if exit.has_point(center):
			return {"found": true, "nearest": center}
		var cx := cell % nx
		var cy := int(cell / float(nx))
		for dir: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
			var ncx := cx + dir.x
			var ncy := cy + dir.y
			if ncx < 0 or ncy < 0 or ncx >= nx or ncy >= ny:
				continue
			var next := ncy * nx + ncx
			if visited[next] == 1 or blocked[next] == 1:
				continue
			visited[next] = 1
			queue.append(next)
	return {"found": false, "nearest": nearest}


# --- check B: exact rigid-pair pose BFS ------------------------------------

func _check_pair(data: Dictionary, span: float) -> Dictionary:
	var room: Rect2 = data["room"]
	var exit: Rect2 = data["exit"]
	var walls: Array[Rect2] = data["walls"]
	var radius: float = data["player_radius"]
	var half_t: float = data["glass_half_thickness"]
	var grip: float = data["grip_offset"]
	var nx := int(ceil(room.size.x / CELL))
	var ny := int(ceil(room.size.y / CELL))

	var offsets: Array[Vector2] = []
	for i in ANGLE_STEPS:
		offsets.append(Vector2.RIGHT.rotated(TAU * float(i) / float(ANGLE_STEPS)) * span)

	var total := nx * ny * ANGLE_STEPS
	var visited := PackedByteArray()
	visited.resize(total)
	var queue := PackedInt32Array()

	# Seed states: A near Bob's start, B near Joe's start, both within SEED_RADIUS.
	var seed_cells := 0
	var bob_start: Vector2 = data["bob_start"]
	var joe_start: Vector2 = data["joe_start"]
	for cy in range(int((bob_start.y - SEED_RADIUS) / CELL), int((bob_start.y + SEED_RADIUS) / CELL) + 1):
		for cx in range(int((bob_start.x - SEED_RADIUS) / CELL), int((bob_start.x + SEED_RADIUS) / CELL) + 1):
			if cx < 0 or cy < 0 or cx >= nx or cy >= ny:
				continue
			var cell := cy * nx + cx
			var a := _cell_center(cell, nx, room)
			for angle in ANGLE_STEPS:
				var b := a + offsets[angle]
				if b.distance_to(joe_start) > SEED_RADIUS:
					continue
				var state := cell * ANGLE_STEPS + angle
				if visited[state] == 1:
					continue
				if _pair_state_clear(a, b, walls, radius, grip, half_t):
					visited[state] = 1
					queue.append(state)
					seed_cells += 1
	if queue.is_empty():
		return {"pass": false, "detail": "no valid seed state near the start positions at this span"}

	var head := 0
	var best := {"dist": INF, "a": Vector2.ZERO, "b": Vector2.ZERO, "angle": 0}
	while head < queue.size():
		var state: int = queue[head]
		head += 1
		var cell := int(state / float(ANGLE_STEPS))
		var angle := state % ANGLE_STEPS
		var a := _cell_center(cell, nx, room)
		var b := a + offsets[angle]
		var mid := (a + b) * 0.5
		var d := _rect_distance(mid, exit)
		if d < best["dist"]:
			best = {"dist": d, "a": a, "b": b, "angle": angle}
		if _circle_overlaps_rect(a, radius, exit) and _circle_overlaps_rect(b, radius, exit):
			return {"pass": true, "detail": "reached with %d states explored" % (head)}
		var cx := cell % nx
		var cy := int(cell / float(nx))
		for step: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN,
				Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1)]:
			var ncx := cx + step.x
			var ncy := cy + step.y
			if ncx < 0 or ncy < 0 or ncx >= nx or ncy >= ny:
				continue
			var next_cell := ncy * nx + ncx
			var next_state := next_cell * ANGLE_STEPS + angle
			if visited[next_state] == 1:
				continue
			var na := _cell_center(next_cell, nx, room)
			var nb := na + offsets[angle]
			if _pair_state_clear(na, nb, walls, radius, grip, half_t):
				visited[next_state] = 1
				queue.append(next_state)
		for delta: int in [-1, 1]:
			var next_angle := posmod(angle + delta, ANGLE_STEPS)
			var rot_state := cell * ANGLE_STEPS + next_angle
			if visited[rot_state] == 1:
				continue
			var rb := a + offsets[next_angle]
			if _pair_state_clear(a, rb, walls, radius, grip, half_t):
				visited[rot_state] = 1
				queue.append(rot_state)

	return {
		"pass": false,
		"detail": "blocked before the exit; closest midpoint %s (%.0f px from exit), pose A=%s B=%s angle=%d deg, explored %d states" % [
			(best["a"] + best["b"]) * 0.5, best["dist"], best["a"], best["b"], int(best["angle"] * 360.0 / ANGLE_STEPS), head,
		],
	}


func _pair_state_clear(a: Vector2, b: Vector2, walls: Array[Rect2], radius: float, grip: float, half_t: float) -> bool:
	if not _circle_free(a, walls, radius) or not _circle_free(b, walls, radius):
		return false
	var delta := b - a
	var distance := delta.length()
	if distance <= 0.001:
		return false
	var u := delta / distance
	var h1 := a + u * grip
	var h2 := b - u * grip
	var length := h1.distance_to(h2)
	if length <= 0.0:
		return false
	var center := (h1 + h2) * 0.5
	var v := Vector2(-u.y, u.x) * half_t
	var half := u * (length * 0.5)
	var corners := PackedVector2Array([
		center - half - v, center + half - v, center + half + v, center - half + v,
	])
	var bbox := Rect2(corners[0], Vector2.ZERO)
	for corner: Vector2 in corners:
		bbox = bbox.expand(corner)
	for wall: Rect2 in walls:
		if not bbox.intersects(wall):
			continue
		if _poly_overlaps_rect(corners, wall):
			return false
	return true


func _circle_free(center: Vector2, walls: Array[Rect2], radius: float) -> bool:
	for wall: Rect2 in walls:
		if _rect_distance(center, wall) <= radius:
			return false
	return true


# --- geometry helpers -----------------------------------------------------

func _poly_overlaps_rect(poly: PackedVector2Array, rect: Rect2) -> bool:
	var rect_poly := PackedVector2Array([
		rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y),
	])
	var axes: Array[Vector2] = [Vector2.RIGHT, Vector2.DOWN]
	for i in poly.size():
		var edge := poly[(i + 1) % poly.size()] - poly[i]
		axes.append(Vector2(-edge.y, edge.x).normalized())
	for axis: Vector2 in axes:
		var min_a := INF
		var max_a := -INF
		for p: Vector2 in poly:
			var proj := p.dot(axis)
			min_a = minf(min_a, proj)
			max_a = maxf(max_a, proj)
		var min_b := INF
		var max_b := -INF
		for p: Vector2 in rect_poly:
			var proj := p.dot(axis)
			min_b = minf(min_b, proj)
			max_b = maxf(max_b, proj)
		if max_a <= min_b + 0.0001 or max_b <= min_a + 0.0001:
			return false
	return true


func _rect_distance(point: Vector2, rect: Rect2) -> float:
	var closest := Vector2(
		clampf(point.x, rect.position.x, rect.end.x),
		clampf(point.y, rect.position.y, rect.end.y)
	)
	return point.distance_to(closest)


func _circle_overlaps_rect(center: Vector2, radius: float, rect: Rect2) -> bool:
	return _rect_distance(center, rect) <= radius


func _clearance(point: Vector2, walls: Array[Rect2]) -> float:
	var best := INF
	for wall: Rect2 in walls:
		best = minf(best, _rect_distance(point, wall))
	return best


func _cell_center(cell: int, nx: int, room: Rect2) -> Vector2:
	var cx := cell % nx
	var cy := int(cell / float(nx))
	return room.position + Vector2((cx + 0.5) * CELL, (cy + 0.5) * CELL)


func _cell_index(point: Vector2, room: Rect2, nx: int, ny: int) -> int:
	var cx := int(floor((point.x - room.position.x) / CELL))
	var cy := int(floor((point.y - room.position.y) / CELL))
	if cx < 0 or cy < 0 or cx >= nx or cy >= ny:
		return -1
	return cy * nx + cx
