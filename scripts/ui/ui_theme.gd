class_name UiTheme
extends RefCounted
## Shared design tokens and style factories for the museum-heist UI shell.
##
## Principles: one accent (museum gold, reserved for titles and primary
## actions), warm off-white text on dark translucent panels, muted secondary
## text, and status colours used only where they carry meaning (always
## paired with text, never colour alone).

# --- Colours ---------------------------------------------------------------

const TEXT_PRIMARY := Color(0.96, 0.93, 0.86) ## Warm off-white.
const TEXT_SECONDARY := Color(0.74, 0.71, 0.64) ## Muted warm grey for secondary readouts.
const TEXT_ON_GOLD := Color(0.13, 0.10, 0.03) ## Dark text on gold-filled controls.
const ON_GOLD := TEXT_ON_GOLD

const ACCENT_GOLD := Color(0.85, 0.68, 0.30)
const GOLD := ACCENT_GOLD
const GOLD_BRIGHT := Color(0.93, 0.77, 0.39)
const GOLD_DARK := Color(0.70, 0.55, 0.23)
const GOLD_BORDER := Color(0.68, 0.55, 0.22, 0.90)

const STATUS_GOOD := Color(0.42, 0.80, 0.50)
const STATUS_WARN := Color(0.95, 0.72, 0.30)
const STATUS_BAD := Color(0.95, 0.44, 0.38)
const GOOD := STATUS_GOOD
const WARN := STATUS_WARN
const BAD := STATUS_BAD

const PANEL_BG := Color(0.05, 0.06, 0.09, 0.92)
const PANEL_BG_OPAQUE := Color(0.05, 0.06, 0.09, 0.97)
const PANEL_BORDER := GOLD_BORDER
const PANEL_BORDER_MUTED := Color(0.68, 0.55, 0.22, 0.55)

const SECONDARY_BG := Color(0.10, 0.11, 0.15, 0.88)
const SECONDARY_BG_HOVER := Color(0.17, 0.18, 0.23, 0.96)
const SECONDARY_BG_PRESSED := Color(0.06, 0.07, 0.10, 1.0)
const SECONDARY_BORDER := Color(0.58, 0.55, 0.48, 0.90)
const SECONDARY_BORDER_HOVER := Color(0.68, 0.55, 0.22, 0.95)

# --- Type scale --------------------------------------------------------------

const TYPE_CAPTION := 12
const TYPE_BODY := 14
const TYPE_EMPHASIS := 16
const TYPE_PANEL_TITLE := 20
const TYPE_SCREEN_TITLE := 34
const TYPE_SCREEN_TITLE_LARGE := 40

const PANEL_RADIUS := 10
const BUTTON_RADIUS := 8

enum ButtonKind { PRIMARY, SECONDARY }
enum ButtonState { NORMAL, HOVER, PRESSED, FOCUS, DISABLED }


# --- Panels ------------------------------------------------------------------

static func make_panel_style(
		bg: Color = PANEL_BG,
		border: Color = GOLD_BORDER,
		border_width: int = 1,
		radius: int = PANEL_RADIUS) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = bg
	style.border_color = border
	style.set_border_width_all(border_width)
	style.set_corner_radius_all(radius)
	style.content_margin_left = 12.0
	style.content_margin_right = 12.0
	style.content_margin_top = 10.0
	style.content_margin_bottom = 10.0
	return style


static func apply_panel(panel: PanelContainer, bg: Color = PANEL_BG_OPAQUE) -> void:
	if panel == null:
		return
	panel.add_theme_stylebox_override("panel", make_panel_style(bg))


# --- Buttons -----------------------------------------------------------------

static func button_style(kind: int, state: int) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.set_corner_radius_all(BUTTON_RADIUS)
	style.content_margin_left = 16.0
	style.content_margin_right = 16.0
	style.content_margin_top = 8.0
	style.content_margin_bottom = 8.0

	if state == ButtonState.FOCUS:
		style.draw_center = false
		style.border_color = GOLD_BRIGHT if kind == ButtonKind.PRIMARY else GOLD_BORDER
		style.set_border_width_all(2)
		return style

	if kind == ButtonKind.PRIMARY:
		match state:
			ButtonState.HOVER:
				style.bg_color = GOLD_BRIGHT
			ButtonState.PRESSED:
				style.bg_color = GOLD_DARK
			ButtonState.DISABLED:
				style.bg_color = Color(0.45, 0.39, 0.24, 0.70)
			_:
				style.bg_color = ACCENT_GOLD
		style.border_color = Color(0.55, 0.42, 0.16, 0.90)
		style.set_border_width_all(1)
	else:
		match state:
			ButtonState.HOVER:
				style.bg_color = SECONDARY_BG_HOVER
				style.border_color = SECONDARY_BORDER_HOVER
			ButtonState.PRESSED:
				style.bg_color = SECONDARY_BG_PRESSED
				style.border_color = GOLD_BORDER
			ButtonState.DISABLED:
				style.bg_color = Color(0.08, 0.09, 0.12, 0.60)
				style.border_color = Color(0.40, 0.38, 0.34, 0.60)
			_:
				style.bg_color = SECONDARY_BG
				style.border_color = SECONDARY_BORDER
		style.set_border_width_all(1)
	return style


static func apply_button(button: Button, kind: int) -> void:
	if button == null:
		return
	button.add_theme_stylebox_override("normal", button_style(kind, ButtonState.NORMAL))
	button.add_theme_stylebox_override("hover", button_style(kind, ButtonState.HOVER))
	button.add_theme_stylebox_override("pressed", button_style(kind, ButtonState.PRESSED))
	button.add_theme_stylebox_override("focus", button_style(kind, ButtonState.FOCUS))
	button.add_theme_stylebox_override("disabled", button_style(kind, ButtonState.DISABLED))
	if kind == ButtonKind.PRIMARY:
		button.add_theme_color_override("font_color", TEXT_ON_GOLD)
		button.add_theme_color_override("font_hover_color", TEXT_ON_GOLD)
		button.add_theme_color_override("font_pressed_color", TEXT_ON_GOLD)
		button.add_theme_color_override("font_focus_color", TEXT_ON_GOLD)
		button.add_theme_color_override("font_hover_pressed_color", TEXT_ON_GOLD)
		button.add_theme_color_override("font_disabled_color", Color(0.30, 0.27, 0.18, 0.9))
	else:
		button.add_theme_color_override("font_color", TEXT_PRIMARY)
		button.add_theme_color_override("font_hover_color", TEXT_PRIMARY)
		button.add_theme_color_override("font_pressed_color", ACCENT_GOLD)
		button.add_theme_color_override("font_focus_color", TEXT_PRIMARY)
		button.add_theme_color_override("font_hover_pressed_color", ACCENT_GOLD)
		button.add_theme_color_override("font_disabled_color", TEXT_SECONDARY)


static func apply_primary_button(button: Button) -> void:
	apply_button(button, ButtonKind.PRIMARY)


static func apply_secondary_button(button: Button) -> void:
	apply_button(button, ButtonKind.SECONDARY)


# --- Labels ------------------------------------------------------------------

static func apply_label(label: Label, font_size: int, color: Color) -> void:
	if label == null:
		return
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
