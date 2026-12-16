class_name PauseMenu
extends CanvasLayer
## In-game pause menu: Resume / Settings / Quit, styled from UiTheme.
##
## Integration (owned by the level, not this scene)
## -------------------------------------------------
## 1. Instance [code]scenes/ui/pause_menu.tscn[/code] as a child of the level.
##    It defaults to [code]layer = 5[/code] and
##    [code]PROCESS_MODE_ALWAYS[/code], so it keeps responding while the
##    scene tree is paused.
## 2. Leave [member auto_toggle_on_cancel] enabled (default) and the menu
##    handles Esc itself: Esc opens it, Esc closes it, Esc backs out of the
##    settings drawer first. No level code is required.
##    If the level wants to own the key instead, set it to false and call
##    [method open] / [method close] / [method toggle].
## 3. Set [member can_open] to false while the mission result overlay is
##    showing so Esc cannot stack the pause menu on top of the result.
##
## Behaviour
## ---------
## [method open] pauses the tree when [member pause_gameplay] is true and
## focuses Resume; [method close] restores the pause state it changed, so a
## pause owned by someone else is never clobbered. "Quit" emits
## [signal quit_requested] and, when [member perform_navigation] is true,
## returns to the main menu.

signal opened
signal closed
signal quit_requested

@export_group("Behaviour")
## Change scene on Quit (to the main menu). Disable in tests to assert signals only.
@export var perform_navigation: bool = true
## Set get_tree().paused while the menu is open.
@export var pause_gameplay: bool = true
## Handle Esc (ui_cancel) without level code: open when closed, close when open.
@export var auto_toggle_on_cancel: bool = true
## Level may clear this (e.g. once the result overlay is visible).
@export var can_open: bool = true

@export_group("Navigation")
@export var main_menu_scene_path: String = "res://scenes/ui/main_menu.tscn"

@onready var _dim: ColorRect = $Dim
@onready var _panel: PanelContainer = $Center/Panel
@onready var _title: Label = $Center/Panel/Margin/VBox/Title
@onready var _subtitle: Label = $Center/Panel/Margin/VBox/Subtitle
@onready var _resume_button: Button = $Center/Panel/Margin/VBox/Resume
@onready var _settings_button: Button = $Center/Panel/Margin/VBox/Settings
@onready var _quit_button: Button = $Center/Panel/Margin/VBox/Quit
@onready var _settings_panel: PanelContainer = $Center/Panel/Margin/VBox/SettingsPanel
@onready var _hints_check: CheckBox = $Center/Panel/Margin/VBox/SettingsPanel/SettingsMargin/SettingsVBox/HintsCheck
@onready var _back_button: Button = $Center/Panel/Margin/VBox/SettingsPanel/SettingsMargin/SettingsVBox/Back

var _paused_by_menu: bool = false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	# All styling comes from UiTheme so the scene file stays structure-only.
	UiTheme.apply_dim(_dim)
	UiTheme.apply_panel(_panel)
	UiTheme.apply_secondary_panel(_settings_panel)
	UiTheme.apply_screen_title(_title)
	UiTheme.apply_subtitle(_subtitle)
	UiTheme.apply_checkbox(_hints_check)
	UiTheme.apply_primary_button(_resume_button)
	UiTheme.apply_secondary_button(_settings_button)
	UiTheme.apply_secondary_button(_quit_button)
	UiTheme.apply_secondary_button(_back_button)

	_resume_button.pressed.connect(close)
	_settings_button.pressed.connect(_on_settings_pressed)
	_quit_button.pressed.connect(_on_quit_pressed)
	_back_button.pressed.connect(_on_back_pressed)
	_hints_check.set_pressed_no_signal(SettingsStore.load_show_control_hints())
	_hints_check.toggled.connect(_on_hints_toggled)
	_settings_panel.visible = false


## True while the menu is on screen.
func is_open() -> bool:
	return visible


## Show the menu, pause gameplay (once) and focus Resume. No-op when already
## open or when [member can_open] is false.
func open() -> void:
	if visible or not can_open:
		return
	visible = true
	_settings_panel.visible = false
	if pause_gameplay and not get_tree().paused:
		get_tree().paused = true
		_paused_by_menu = true
	_resume_button.grab_focus()
	opened.emit()


## Hide the menu and restore the pause state it changed. No-op when closed.
func close() -> void:
	if not visible:
		return
	visible = false
	_settings_panel.visible = false
	if _paused_by_menu:
		get_tree().paused = false
		_paused_by_menu = false
	closed.emit()


## Open when closed, close when open.
func toggle() -> void:
	if visible:
		close()
	else:
		open()


func _unhandled_input(event: InputEvent) -> void:
	if not auto_toggle_on_cancel or not event.is_action_pressed("ui_cancel"):
		return
	if _settings_panel.visible:
		_on_back_pressed()
	elif visible:
		close()
	elif can_open:
		open()
	else:
		return
	get_viewport().set_input_as_handled()


func _on_settings_pressed() -> void:
	_settings_panel.visible = true
	_hints_check.grab_focus()


func _on_back_pressed() -> void:
	_settings_panel.visible = false
	_settings_button.grab_focus()


func _on_hints_toggled(toggled_on: bool) -> void:
	SettingsStore.save_show_control_hints(toggled_on)


func _on_quit_pressed() -> void:
	quit_requested.emit()
	if perform_navigation:
		close()
		get_tree().change_scene_to_file(main_menu_scene_path)
