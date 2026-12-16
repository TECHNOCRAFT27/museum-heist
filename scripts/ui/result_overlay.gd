class_name ResultOverlay
extends CanvasLayer
## Checkpoint 5.3: one reusable screen for mission failure and completion.
## Navigation is behind perform_navigation so headless tests can assert signals
## without reloading the test harness scene.

signal restart_requested
signal main_menu_requested

@export var perform_navigation: bool = true
@export var main_menu_scene_path: String = "res://scenes/ui/main_menu.tscn"

@onready var _dim: ColorRect = $Dim
@onready var _panel: PanelContainer = $Center/Panel
@onready var _title: Label = $Center/Panel/Margin/VBox/Title
@onready var _reason: Label = $Center/Panel/Margin/VBox/Reason
@onready var _time: Label = $Center/Panel/Margin/VBox/Time
@onready var _restart_button: Button = $Center/Panel/Margin/VBox/Buttons/Restart
@onready var _main_menu_button: Button = $Center/Panel/Margin/VBox/Buttons/MainMenu


func _ready() -> void:
	UiTheme.apply_dim(_dim, UiTheme.DIM_FAILURE)
	UiTheme.apply_panel(_panel)
	UiTheme.apply_primary_button(_restart_button)
	UiTheme.apply_secondary_button(_main_menu_button)
	# Default (failure) title colour; show_completion/show_failure override it.
	UiTheme.apply_screen_title(_title, UiTheme.STATUS_BAD)
	UiTheme.apply_label(_reason, UiTheme.TYPE_EMPHASIS, UiTheme.TEXT_PRIMARY)
	UiTheme.apply_caption(_time)
	_restart_button.pressed.connect(_on_restart_pressed)
	_main_menu_button.pressed.connect(_on_main_menu_pressed)


## Called by MissionController.mission_failed(reason, elapsed_seconds).
func show_failure(reason: String, elapsed_seconds: float) -> void:
	UiTheme.apply_dim(_dim, UiTheme.DIM_FAILURE)
	UiTheme.apply_panel_border(_panel, UiTheme.STATUS_BAD_BORDER)
	_title.text = "MISSION FAILED"
	_title.add_theme_color_override("font_color", UiTheme.STATUS_BAD)
	_reason.text = _failure_text(reason)
	_time.text = "Time  %.1f s" % elapsed_seconds
	visible = true
	_restart_button.grab_focus()


## Called by MissionController.mission_completed(elapsed_seconds).
func show_completion(elapsed_seconds: float) -> void:
	UiTheme.apply_dim(_dim, UiTheme.DIM_SUCCESS)
	UiTheme.apply_panel_border(_panel, UiTheme.GOLD_BORDER)
	_title.text = "GLASS DELIVERED"
	_title.add_theme_color_override("font_color", UiTheme.ACCENT_GOLD)
	_reason.text = "Both players reached the exit with the glass intact."
	_time.text = "Time  %.1f s" % elapsed_seconds
	visible = true
	_restart_button.grab_focus()


func _failure_text(reason: String) -> String:
	match reason:
		"OVERSTRETCH":
			return "Bob and Joe pulled the glass too far apart."
		"COMPRESS":
			return "Bob and Joe pushed the glass too close together."
		"ENVIRONMENT":
			return "The glass struck a museum obstacle."
		"GLASS_BROKEN":
			return "The glass broke while being carried."
		_:
			return "Mission failed: %s." % reason


func _on_restart_pressed() -> void:
	restart_requested.emit()
	if perform_navigation:
		# A scene reload is the cleanest fresh session: all nodes are recreated.
		get_tree().reload_current_scene()


func _on_main_menu_pressed() -> void:
	main_menu_requested.emit()
	if perform_navigation:
		get_tree().change_scene_to_file(main_menu_scene_path)
