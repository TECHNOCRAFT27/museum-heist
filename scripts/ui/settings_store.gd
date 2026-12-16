class_name SettingsStore
extends RefCounted
## Small persistent settings store for the museum-heist shell.
## ConfigFile works on desktop and degrades to defaults in restricted browsers.

const SETTINGS_PATH := "user://museum_heist_settings.cfg"
const SECTION := "display"
const KEY_SHOW_CONTROL_HINTS := "show_control_hints"
const DEFAULT_SHOW_CONTROL_HINTS := true


static func load_show_control_hints() -> bool:
	var cfg := ConfigFile.new()
	if cfg.load(SETTINGS_PATH) != OK:
		return DEFAULT_SHOW_CONTROL_HINTS
	return bool(cfg.get_value(SECTION, KEY_SHOW_CONTROL_HINTS, DEFAULT_SHOW_CONTROL_HINTS))


static func save_show_control_hints(value: bool) -> void:
	var cfg := ConfigFile.new()
	cfg.load(SETTINGS_PATH)
	cfg.set_value(SECTION, KEY_SHOW_CONTROL_HINTS, value)
	cfg.save(SETTINGS_PATH)
