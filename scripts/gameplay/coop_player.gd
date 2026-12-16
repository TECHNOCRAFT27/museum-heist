class_name CoopPlayer
extends CharacterBody2D
## Shared movement behaviour for both local co-op characters.
## Bob and Joe differ only in action_prefix (set in their own scripts)
## and the Body sprite chosen from it (bob.svg / joe.svg).

const LAYER_WORLD := 1      # physics layer 1 (bit 0)
const LAYER_PLAYERS := 2    # physics layer 2 (bit 1)

## Body sprites are pre-coloured (assets/sprites/README.md: leave modulate white).
const BODY_TEXTURES := {
	"bob": preload("res://assets/sprites/bob_painted.png"),
	"joe": preload("res://assets/sprites/joe_painted.png"),
}

@export var action_prefix: String = "bob"
@export var player_name: String = "Player"
@export var speed: float = 200.0
@export var body_color: Color = Color.WHITE
## Colour of the floating name label (lightened body colour, set in bob.gd/joe.gd).
@export var name_color: Color = Color.WHITE

@export_group("Feel")
## How fast the character reaches full speed (px/s squared). 0 = instant.
@export var acceleration: float = 1500.0
## How fast the character stops without input (px/s squared). 0 = instant.
@export var deceleration: float = 1900.0
## Vertical bounce of the body sprite while walking, in pixels.
@export var walk_bob_amplitude: float = 2.4
## Bob cycles per pixel travelled (higher = quicker steps).
@export var walk_bob_frequency: float = 0.055
## Sideways lean toward the movement direction, in pixels.
@export var walk_lean: float = 1.4

var _body_sprite: Sprite2D
var _body_base_offset := Vector2.ZERO
var _body_base_rotation := 0.0
var _walk_phase := 0.0


func _ready() -> void:
	# Top-down movement: no floor/ceiling concept.
	motion_mode = MOTION_MODE_FLOATING
	# Players collide with the world only: not with each other, not with the glass.
	collision_layer = LAYER_PLAYERS
	collision_mask = LAYER_WORLD

	# Visuals are optional so the old scratch scene (level/test.tscn) still runs.
	# Body is normally a Sprite2D with baked-in art colours (bob.svg / joe.svg);
	# the legacy placeholder was a Polygon2D tinted by the level's body_color.
	var sprite := get_node_or_null("Body") as Sprite2D
	if sprite and BODY_TEXTURES.has(action_prefix):
		sprite.texture = BODY_TEXTURES[action_prefix]
		sprite.centered = true
		sprite.offset = Vector2.ZERO
		sprite.scale = Vector2(0.58, 0.58)
	if sprite:
		_body_sprite = sprite
		_body_base_offset = sprite.offset
		_body_base_rotation = sprite.rotation
	var body := get_node_or_null("Body") as Polygon2D
	if body:
		body.color = body_color

	var name_label := get_node_or_null("NameLabel") as Label
	if name_label:
		name_label.text = player_name
		# World-space labels sit over gameplay: bright text + strong dark
		# outline keeps the name readable over pillars, glass and floors.
		name_label.add_theme_color_override("font_color", name_color)
		name_label.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.85))
		name_label.add_theme_constant_override("outline_size", 8)
	GameTuning.settings_changed.connect(_apply_tuning)
	_apply_tuning(GameTuning.values)


func _apply_tuning(values: Dictionary) -> void:
	speed = maxf(0.0, float(values.get("player_speed", speed)))


func _physics_process(delta: float) -> void:
	var direction := Input.get_vector(
		action_prefix + "_left",
		action_prefix + "_right",
		action_prefix + "_up",
		action_prefix + "_down"
	)

	# Ease toward the input instead of snapping: quick to start, quick to
	# stop, but never a hard 0-100 jump.
	var target_velocity := direction * speed
	var rate := acceleration if direction != Vector2.ZERO else deceleration
	if rate > 0.0:
		velocity = velocity.move_toward(target_velocity, rate * delta)
	else:
		velocity = target_velocity
	move_and_slide()
	_update_walk_visual(direction, delta)


func _update_walk_visual(direction: Vector2, delta: float) -> void:
	if _body_sprite == null:
		return
	var speed_ratio := clampf(velocity.length() / maxf(speed, 1.0), 0.0, 1.0)
	# The art is drawn front-facing: mirroring is the readable left/right
	# facing cue. Vertical-only movement keeps the last side.
	if absf(direction.x) > 0.05:
		_body_sprite.flip_h = direction.x < 0.0
	if speed_ratio > 0.01:
		_walk_phase = fmod(_walk_phase + velocity.length() * delta * walk_bob_frequency, TAU)
	var bob := absf(sin(_walk_phase)) * walk_bob_amplitude * speed_ratio
	var lean := direction.x * walk_lean * speed_ratio
	_body_sprite.offset = _body_base_offset + Vector2(lean, -bob)
	# Small counter-tilt sells the step without moving the collision circle.
	var tilt := sin(_walk_phase) * 0.025 * speed_ratio
	_body_sprite.rotation = _body_base_rotation + (tilt if not _body_sprite.flip_h else -tilt)
