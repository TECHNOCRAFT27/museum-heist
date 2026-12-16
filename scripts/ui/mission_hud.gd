class_name MissionHUD
extends CanvasLayer
## Checkpoint 5.4 HUD: compact, readable, viewport-anchored readouts.
## It still reads existing debug state; no gameplay math lives here.
## The scene's "VBox" node is a GridContainer so the CK4 node paths stay valid
## while the six readouts occupy three compact rows instead of seven tall ones.

@export_group("References")
@export var mission_controller_path: NodePath = ^"../MissionController"
@export var glass_path: NodePath = ^"../Glass"
## Optional control-hints label. Missing in isolated HUD test scenes.
@export var instructions_path: NodePath = ^"../Instructions"

@export_group("Warnings")
## How close to the failure tolerance before the warning turns amber.
@export_range(0.0, 1.0, 0.05) var warning_margin_m: float = 0.3

@onready var _panel: PanelContainer = $Panel
@onready var _time_label: Label = $Panel/Margin/VBox/Time
@onready var _glass_label: Label = $Panel/Margin/VBox/GlassState
@onready var _distance_label: Label = $Panel/Margin/VBox/Distance
@onready var _gap_label: Label = $Panel/Margin/VBox/Gap
@onready var _status_label: Label = $Panel/Margin/VBox/MissionStatus
@onready var _warning_label: Label = $Panel/Margin/VBox/Warning

# Colours come from UiTheme: neutral readouts stay warm off-white / muted
# secondary; status colours appear only when they carry meaning (and are
# always paired with the label text).

var _mission: MissionController
var _glass: GlassFrame
var _instructions: CanvasItem


func _ready() -> void:
	_mission = get_node_or_null(mission_controller_path) as MissionController
	_glass = get_node_or_null(glass_path) as GlassFrame
	_instructions = get_node_or_null(instructions_path) as CanvasItem
	if _instructions != null:
		_instructions.visible = SettingsStore.load_show_control_hints()
	# Style first (from UiTheme tokens only), so the HUD looks right even in
	# isolated test scenes that have no mission controller or glass.
	# Hierarchy: mission status + warning are emphasis; glass state is body in
	# primary text; time/distance/gap are body in muted secondary text.
	UiTheme.apply_panel(_panel, UiTheme.PANEL_BG)
	UiTheme.apply_label(_time_label, UiTheme.TYPE_BODY, UiTheme.TEXT_SECONDARY)
	UiTheme.apply_label(_status_label, UiTheme.TYPE_EMPHASIS, UiTheme.TEXT_PRIMARY)
	UiTheme.apply_label(_glass_label, UiTheme.TYPE_BODY, UiTheme.TEXT_PRIMARY)
	UiTheme.apply_label(_distance_label, UiTheme.TYPE_BODY, UiTheme.TEXT_SECONDARY)
	UiTheme.apply_label(_gap_label, UiTheme.TYPE_BODY, UiTheme.TEXT_SECONDARY)
	UiTheme.apply_label(_warning_label, UiTheme.TYPE_EMPHASIS, UiTheme.TEXT_PRIMARY)
	if _mission == null or _glass == null:
		push_error("MissionHUD: could not resolve mission controller or glass")
		set_physics_process(false)
		return
	_update()


func _physics_process(_delta: float) -> void:
	_update()


func _update() -> void:
	var mission_state := _mission.get_debug_state()
	var glass_state := _glass.get_debug_state()

	_time_label.text = "TIME  %s" % _format_time(float(mission_state["elapsed_seconds"]))

	var carry_state := String(glass_state["carry_state"])
	_glass_label.text = "GLASS  %s" % carry_state
	_glass_label.add_theme_color_override("font_color", _carry_colour(carry_state))

	var distance := float(glass_state["distance_m"])
	_distance_label.text = "DIST  %.2f m" % distance

	var gap := float(glass_state["gap_m"])
	var sign_text := "+" if gap >= 0.0 else ""
	_gap_label.text = "GAP  %s%.2f m" % [sign_text, gap]

	var status_text := String(mission_state["status"])
	_status_label.text = "MISSION  %s" % status_text
	var status_colour := UiTheme.TEXT_PRIMARY
	if status_text == "COMPLETED":
		status_colour = UiTheme.STATUS_GOOD
	elif status_text == "FAILED":
		status_colour = UiTheme.STATUS_BAD
	_status_label.add_theme_color_override("font_color", status_colour)

	_update_warning(carry_state, gap)


## Warnings use the same tolerance values as GlassFrame, so the HUD never
## contradicts the actual failure rule.
func _update_warning(carry_state: String, gap: float) -> void:
	var warning_text := "SAFE BAND"
	var warning_colour := UiTheme.TEXT_PRIMARY

	if carry_state == "BROKEN":
		warning_text = "GLASS BROKEN"
		warning_colour = UiTheme.STATUS_BAD
	elif carry_state == "DROPPED":
		warning_text = "GLASS DROPPED"
		warning_colour = UiTheme.STATUS_BAD
	else:
		var pos_tol := maxf(_glass.positive_tolerance_m, 0.0)
		var neg_tol := maxf(_glass.negative_tolerance_m, 0.0)
		var margin := maxf(warning_margin_m, 0.0)
		if gap >= pos_tol - margin - 0.0001:
			warning_text = "LIMIT: TOO FAR"
			warning_colour = UiTheme.STATUS_WARN
		elif gap <= -neg_tol + margin + 0.0001:
			warning_text = "LIMIT: TOO CLOSE"
			warning_colour = UiTheme.STATUS_WARN

	_warning_label.text = warning_text
	_warning_label.add_theme_color_override("font_color", warning_colour)


func _carry_colour(carry_state: String) -> Color:
	match carry_state:
		"OVERSTRETCHED", "COMPRESSED":
			return UiTheme.STATUS_WARN
		"DROPPED", "BROKEN":
			return UiTheme.STATUS_BAD
		_:
			return UiTheme.TEXT_PRIMARY


func _format_time(seconds: float) -> String:
	var mins := int(floor(seconds / 60.0))
	var secs := int(floor(seconds)) % 60
	var tenths := int(floor((seconds - float(int(seconds))) * 10.0)) % 10
	return "%02d:%02d.%d" % [mins, secs, tenths]
