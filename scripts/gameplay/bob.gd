extends CoopPlayer
## Bob - Player 1. Moves with WASD.


func _ready() -> void:
	action_prefix = "bob"
	player_name = "Bob"
	name_color = Color(1.0, 0.62, 0.58)
	super._ready()
