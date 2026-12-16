extends CoopPlayer
## Joe - Player 2. Moves with the arrow keys.


func _ready() -> void:
	action_prefix = "joe"
	player_name = "Joe"
	name_color = Color(0.78, 0.66, 1.0)
	super._ready()
