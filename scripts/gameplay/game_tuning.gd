extends Node
## Reads the dashboard's validated local tuning file while a desktop game runs.
## Dashboard writes are therefore applied live without changing scene files.

signal settings_changed(values: Dictionary)

const DEFAULT_SERVER_URL := "http://127.0.0.1:8765"
const POLL_SECONDS := 1.0
const DEFAULTS := {
	"player_speed": 200.0,
	"camera_merge_distance": 430.0,
	"camera_split_distance": 510.0,
	"target_distance_m": 4.0,
	"glass_tolerance_m": 1.0,
}

var values: Dictionary = DEFAULTS.duplicate()
var revision := -1
var _request: HTTPRequest


func _ready() -> void:
	_request = HTTPRequest.new()
	_request.timeout = 2.0
	_request.request_completed.connect(_on_request_completed)
	add_child(_request)
	_poll()
	_poll_forever()


func _poll_forever() -> void:
	while is_inside_tree():
		await get_tree().create_timer(POLL_SECONDS).timeout
		if is_inside_tree():
			_poll()


func _poll() -> void:
	if _request == null or _request.get_http_client_status() != HTTPClient.STATUS_DISCONNECTED:
		return
	var server_url := OS.get_environment("MUSEUM_DASHBOARD_URL").strip_edges()
	if server_url.is_empty():
		server_url = DEFAULT_SERVER_URL
	_request.request(server_url.trim_suffix("/") + "/api/game-tuning", ["Cache-Control: no-cache"])


func _on_request_completed(result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or response_code != 200:
		return
	var decoded: Variant = JSON.parse_string(body.get_string_from_utf8())
	if not decoded is Dictionary:
		return
	var next_revision := int(decoded.get("revision", -1))
	var next_values: Variant = decoded.get("values", {})
	if next_revision <= revision or not next_values is Dictionary:
		return
	# Merge over the defaults: a partial or malformed payload keeps the
	# built-in value for every key it does not supply.
	var merged := DEFAULTS.duplicate()
	for key: String in DEFAULTS:
		var value: Variant = next_values.get(key)
		if value is int or value is float:
			merged[key] = float(value)
	values = merged
	revision = next_revision
	settings_changed.emit(values.duplicate())
