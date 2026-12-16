class_name GlassCollisionDetector
extends Node2D
## Checkpoint 5.2: environment collision for the carried glass.
## This node creates NO body, joint or player correction. It asks PhysicsServer2D
## whether the glass footprint overlaps real world-layer collision shapes.

@export_group("References")
@export var glass_path: NodePath = ^"../Glass"

@export_group("Query")
## Layer bit mask. Museum walls/obstacles are on layer 1; players are on layer 2.
@export var world_collision_mask: int = 1
@export var max_results: int = 8

var last_overlap_count := 0
var last_hit_name := ""
var query_count := 0

var _glass: GlassFrame
var _shape := RectangleShape2D.new()
var _query := PhysicsShapeQueryParameters2D.new()


func _ready() -> void:
	_glass = get_node_or_null(glass_path) as GlassFrame
	if _glass == null:
		push_error("GlassCollisionDetector: cannot resolve glass at %s" % glass_path)
		set_physics_process(false)
		return

	_query.shape = _shape
	_query.collision_mask = world_collision_mask
	_query.collide_with_bodies = true
	_query.collide_with_areas = false


## True when the current carried-glass footprint touches a world collider.
## Called by GlassFrame after it has updated its geometry, before gap failure.
func has_environment_overlap() -> bool:
	query_count += 1
	if _glass == null:
		return false

	var footprint: Dictionary = _glass.call("get_collision_footprint") as Dictionary
	var size: Vector2 = footprint.get("size", Vector2.ZERO)
	if size.x <= 0.0 or size.y <= 0.0:
		last_overlap_count = 0
		last_hit_name = ""
		return false

	_shape.size = size
	_query.transform = footprint.get("transform", Transform2D.IDENTITY)

	var world: World2D = get_world_2d()
	if world == null:
		last_overlap_count = 0
		last_hit_name = ""
		return false

	var hits: Array = world.direct_space_state.intersect_shape(_query, max_results)
	last_overlap_count = hits.size()
	if hits.is_empty():
		last_hit_name = ""
		return false

	var collider: Object = hits[0].get("collider")
	last_hit_name = collider.name if collider is Node else "<non-node collider>"
	return true


func get_debug_state() -> Dictionary:
	return {
		"glass_path": String(glass_path),
		"world_collision_mask": world_collision_mask,
		"query_count": query_count,
		"last_overlap_count": last_overlap_count,
		"last_hit_name": last_hit_name,
	}
