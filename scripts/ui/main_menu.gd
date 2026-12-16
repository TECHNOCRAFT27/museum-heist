class_name MainMenu
extends CanvasLayer
## Minimal museum-heist menu dependency for Checkpoint 5.3.
## Checkpoint 5.1 will polish the theme and make this the project's main scene.

signal play_requested
signal quit_requested

@export var perform_navigation: bool = true
@export var museum_scene_path: String = "res://scenes/levels/museum.tscn"

@onready var _background: ColorRect = $Background
@onready var _panel: PanelContainer = $Center/Panel
@onready var _title: Label = $Center/Panel/Margin/VBox/Title
@onready var _subtitle: Label = $Center/Panel/Margin/VBox/Subtitle
@onready var _play_button: Button = $Center/Panel/Margin/VBox/Play
@onready var _settings_button: Button = $Center/Panel/Margin/VBox/Settings
@onready var _quit_button: Button = $Center/Panel/Margin/VBox/Quit
@onready var _settings_panel: PanelContainer = $Center/Panel/Margin/VBox/SettingsPanel
@onready var _hints_check: CheckBox = $Center/Panel/Margin/VBox/SettingsPanel/SettingsMargin/SettingsVBox/HintsCheck
@onready var _back_button: Button = $Center/Panel/Margin/VBox/SettingsPanel/SettingsMargin/SettingsVBox/Back


func _ready() -> void:
	# All styling comes from UiTheme so the scene file stays structure-only.
	UiTheme.apply_background(_background)
	UiTheme.apply_panel(_panel)
	UiTheme.apply_secondary_panel(_settings_panel)
	UiTheme.apply_screen_title(_title, UiTheme.ACCENT_GOLD, true)
	UiTheme.apply_subtitle(_subtitle)
	UiTheme.apply_checkbox(_hints_check)
	UiTheme.apply_primary_button(_play_button)
	UiTheme.apply_secondary_button(_settings_button)
	UiTheme.apply_secondary_button(_quit_button)
	UiTheme.apply_secondary_button(_back_button)
	_play_button.pressed.connect(_on_play_pressed)
	_settings_button.pressed.connect(_on_settings_pressed)
	_quit_button.pressed.connect(_on_quit_pressed)
	_back_button.pressed.connect(_on_back_pressed)
	_hints_check.set_pressed_no_signal(SettingsStore.load_show_control_hints())
	_hints_check.toggled.connect(_on_hints_toggled)

	# Browsers do not reliably allow scripted tab closing.
	if OS.has_feature("web"):
		_quit_button.visible = false

	_settings_panel.visible = false
	_play_button.grab_focus()


func _unhandled_input(event: InputEvent) -> void:
	# Escape closes the settings sub-panel instead of leaving the menu.
	if event.is_action_pressed("ui_cancel") and _settings_panel.visible:
		_on_back_pressed()
		get_viewport().set_input_as_handled()


func _on_play_pressed() -> void:
	play_requested.emit()
	if perform_navigation:
		get_tree().change_scene_to_file(museum_scene_path)


func _on_settings_pressed() -> void:
	_settings_panel.visible = true
	_hints_check.grab_focus()


func _on_back_pressed() -> void:
	_settings_panel.visible = false
	_settings_button.grab_focus()


func _on_hints_toggled(pressed: bool) -> void:
	SettingsStore.save_show_control_hints(pressed)


func _on_quit_pressed() -> void:
	quit_requested.emit()
	if perform_navigation:
		get_tree().quit()
