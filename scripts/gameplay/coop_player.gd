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
	speed = float(values.get("player_speed", speed))


func _physics_process(_delta: float) -> void:
	var direction := Input.get_vector(
		action_prefix + "_left",
		action_prefix + "_right",
		action_prefix + "_up",
		action_prefix + "_down"
	)

	velocity = direction * speed
	move_and_slide()
