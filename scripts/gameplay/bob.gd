extends CoopPlayer
## Bob - Player 1. Moves with WASD.


func _ready() -> void:
	action_prefix = "bob"
	player_name = "Bob"
	super._ready()
