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
const STATUS_BAD_BORDER := Color(0.95, 0.44, 0.38, 0.90)
const DIM_FAILURE := Color(0.06, 0.015, 0.015, 0.72)
const DIM_SUCCESS := Color(0.03, 0.03, 0.015, 0.68)

const SECONDARY_BG := Color(0.10, 0.11, 0.15, 0.88)
const SECONDARY_BG_HOVER := Color(0.17, 0.18, 0.23, 0.96)
const SECONDARY_BG_PRESSED := Color(0.06, 0.07, 0.10, 1.0)
const SECONDARY_BORDER := Color(0.58, 0.55, 0.48, 0.90)
const SECONDARY_BORDER_HOVER := Color(0.68, 0.55, 0.22, 0.95)

const BACKGROUND := Color(0.03, 0.035, 0.05) ## Full-screen menu backdrop.
const DIM := Color(0.0, 0.0, 0.0, 0.68) ## Modal scrim behind centred panels.

# --- Type scale --------------------------------------------------------------

const TYPE_CAPTION := 12
const TYPE_BODY := 14
const TYPE_EMPHASIS := 16
const TYPE_BUTTON := 18
const TYPE_PANEL_TITLE := 20
const TYPE_SCREEN_TITLE := 34
const TYPE_SCREEN_TITLE_LARGE := 40

const PANEL_RADIUS := 10
const BUTTON_RADIUS := 8

enum ButtonKind { PRIMARY, SECONDARY }
enum ButtonState { NORMAL, HOVER, PRESSED, FOCUS, DISABLED, HOVER_PRESSED }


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


## Nested panel (e.g. the settings drawer inside a menu): same radius and
## padding as a normal panel, but the quieter secondary surface and border.
static func apply_secondary_panel(panel: PanelContainer) -> void:
	if panel == null:
		return
	panel.add_theme_stylebox_override("panel",
			make_panel_style(SECONDARY_BG, PANEL_BORDER_MUTED))


## Solid backdrop behind a full-screen menu.
static func apply_background(rect: ColorRect, color: Color = BACKGROUND) -> void:
	if rect == null:
		return
	rect.color = color


## Modal scrim behind a centred panel (pause / result screens).
static func apply_dim(rect: ColorRect, color: Color = DIM) -> void:
	if rect == null:
		return
	rect.color = color


## Recolour an existing panel's border (e.g. result outcome) while keeping
## its background, radius and content margins from the scene.
static func apply_panel_border(panel: PanelContainer, border_color: Color) -> void:
	if panel == null:
		return
	var current := panel.get_theme_stylebox("panel")
	var style: StyleBoxFlat
	if current is StyleBoxFlat:
		style = current.duplicate() as StyleBoxFlat
	else:
		style = make_panel_style(PANEL_BG_OPAQUE, border_color)
	style.border_color = border_color
	if style.border_width_left <= 0:
		style.set_border_width_all(1)
	panel.add_theme_stylebox_override("panel", style)


## Keyboard/gamepad focus ring: transparent centre, bright gold outline drawn
## outside the control rect so it reads on gold-filled primary buttons too.
static func focus_ring_style(radius: int = BUTTON_RADIUS) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.draw_center = false
	style.border_color = GOLD_BRIGHT
	style.set_border_width_all(2)
	style.set_corner_radius_all(radius + 4)
	style.expand_margin_left = 4.0
	style.expand_margin_right = 4.0
	style.expand_margin_top = 4.0
	style.expand_margin_bottom = 4.0
	return style


# --- Buttons -----------------------------------------------------------------

static func button_style(kind: int, state: int) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.set_corner_radius_all(BUTTON_RADIUS)
	style.content_margin_left = 16.0
	style.content_margin_right = 16.0
	style.content_margin_top = 8.0
	style.content_margin_bottom = 8.0

	if state == ButtonState.FOCUS:
		return focus_ring_style()

	if kind == ButtonKind.PRIMARY:
		match state:
			ButtonState.HOVER:
				style.bg_color = GOLD_BRIGHT
			ButtonState.PRESSED:
				style.bg_color = GOLD_DARK
			ButtonState.HOVER_PRESSED:
				style.bg_color = Color(0.80, 0.64, 0.27)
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
			ButtonState.HOVER_PRESSED:
				style.bg_color = SECONDARY_BG_PRESSED
				style.border_color = GOLD_BRIGHT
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
	button.add_theme_stylebox_override("hover_pressed", button_style(kind, ButtonState.HOVER_PRESSED))
	button.add_theme_stylebox_override("focus", button_style(kind, ButtonState.FOCUS))
	button.add_theme_stylebox_override("disabled", button_style(kind, ButtonState.DISABLED))
	button.add_theme_font_size_override("font_size", TYPE_BUTTON)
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


# --- Checkboxes --------------------------------------------------------------

static func checkbox_style(state: int) -> StyleBoxFlat:
	if state == ButtonState.FOCUS:
		return focus_ring_style()
	var style := StyleBoxFlat.new()
	style.set_corner_radius_all(BUTTON_RADIUS)
	style.content_margin_left = 4.0
	style.content_margin_right = 8.0
	style.content_margin_top = 4.0
	style.content_margin_bottom = 4.0
	match state:
		ButtonState.HOVER:
			style.bg_color = SECONDARY_BG_HOVER
		ButtonState.PRESSED: ## Toggled on.
			style.bg_color = Color(GOLD_BORDER, 0.16)
		ButtonState.HOVER_PRESSED:
			style.bg_color = Color(GOLD_BORDER, 0.28)
		ButtonState.DISABLED:
			style.bg_color = Color(0, 0, 0, 0)
		_:
			style.bg_color = Color(0, 0, 0, 0)
	return style


static func apply_checkbox(check_box: CheckBox) -> void:
	if check_box == null:
		return
	check_box.add_theme_stylebox_override("normal", checkbox_style(ButtonState.NORMAL))
	check_box.add_theme_stylebox_override("hover", checkbox_style(ButtonState.HOVER))
	check_box.add_theme_stylebox_override("pressed", checkbox_style(ButtonState.PRESSED))
	check_box.add_theme_stylebox_override("hover_pressed", checkbox_style(ButtonState.HOVER_PRESSED))
	check_box.add_theme_stylebox_override("focus", checkbox_style(ButtonState.FOCUS))
	check_box.add_theme_stylebox_override("disabled", checkbox_style(ButtonState.DISABLED))
	check_box.add_theme_color_override("font_color", TEXT_PRIMARY)
	check_box.add_theme_color_override("font_hover_color", TEXT_PRIMARY)
	check_box.add_theme_color_override("font_pressed_color", ACCENT_GOLD)
	check_box.add_theme_color_override("font_hover_pressed_color", GOLD_BRIGHT)
	check_box.add_theme_color_override("font_focus_color", TEXT_PRIMARY)
	check_box.add_theme_color_override("font_disabled_color", TEXT_SECONDARY)
	check_box.add_theme_font_size_override("font_size", TYPE_EMPHASIS)
	check_box.add_theme_constant_override("h_separation", 8)
	check_box.add_theme_icon_override("checked", _make_checkbox_icon(true, false))
	check_box.add_theme_icon_override("unchecked", _make_checkbox_icon(false, false))
	check_box.add_theme_icon_override("checked_disabled", _make_checkbox_icon(true, true))
	check_box.add_theme_icon_override("unchecked_disabled", _make_checkbox_icon(false, true))


static func _make_checkbox_icon(checked: bool, disabled: bool) -> ImageTexture:
	var size := 22
	var img := Image.create_empty(size, size, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var border := Color(0.55, 0.52, 0.45, 0.55) if disabled else (
			ACCENT_GOLD if checked else Color(0.78, 0.74, 0.65))
	var inner_fill := Color(0.30, 0.27, 0.20, 0.85) if disabled else (
			ACCENT_GOLD if checked else Color(0.05, 0.06, 0.09, 0.90))
	for y in size:
		for x in size:
			if _inside_rounded_rect(x, y, 2, 19, 5.0):
				img.set_pixel(x, y, inner_fill if _inside_rounded_rect(x, y, 5, 16, 3.0) else border)
	if checked:
		var tick := Color(0.35, 0.30, 0.18, 0.85) if disabled else TEXT_ON_GOLD
		for point in [Vector2(6, 11), Vector2(8, 13), Vector2(10, 15), Vector2(12, 12),
				Vector2(14, 9), Vector2(16, 7)]:
			for dy in 2:
				for dx in 2:
					img.set_pixel(int(point.x) + dx, int(point.y) + dy, tick)
	return ImageTexture.create_from_image(img)


static func _inside_rounded_rect(x: int, y: int, lo: int, hi: int, radius: float) -> bool:
	if x < lo or x > hi or y < lo or y > hi:
		return false
	var cx := clampf(float(x), lo + radius, hi - radius)
	var cy := clampf(float(y), lo + radius, hi - radius)
	return (float(x) - cx) * (float(x) - cx) + (float(y) - cy) * (float(y) - cy) <= radius * radius


# --- Labels ------------------------------------------------------------------

static func apply_label(label: Label, font_size: int, color: Color) -> void:
	if label == null:
		return
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)


# --- Semantic label roles ----------------------------------------------------
# Prefer these in UI scripts so hierarchy stays consistent across screens:
# screen title (gold, largest) > subtitle (muted emphasis) > body (primary)
# > caption (secondary, smallest).

static func apply_screen_title(label: Label, color: Color = ACCENT_GOLD, large: bool = false) -> void:
	apply_label(label, TYPE_SCREEN_TITLE_LARGE if large else TYPE_SCREEN_TITLE, color)


static func apply_panel_title(label: Label, color: Color = ACCENT_GOLD) -> void:
	apply_label(label, TYPE_PANEL_TITLE, color)


static func apply_subtitle(label: Label) -> void:
	apply_label(label, TYPE_EMPHASIS, TEXT_SECONDARY)


static func apply_body(label: Label, color: Color = TEXT_PRIMARY) -> void:
	apply_label(label, TYPE_BODY, color)


static func apply_caption(label: Label) -> void:
	apply_label(label, TYPE_CAPTION, TEXT_SECONDARY)
