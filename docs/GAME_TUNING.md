# Game tuning (live dashboard controls)

`config/game_tuning.json` holds the small set of gameplay values that can be
changed while the game runs. The Virtual Office dashboard edits them, the
dashboard server validates every read and write, and the Godot `GameTuning`
autoload applies them to the running game.

## File format

`config/game_tuning.json` is written by `tools/dashboard/server.py`:

```json
{
  "version": 1,
  "revision": 0,
  "updated_at": null,
  "values": {
    "player_speed": 200.0,
    "camera_merge_distance": 430.0,
    "camera_split_distance": 510.0,
    "target_distance_m": 4.0,
    "glass_tolerance_m": 1.0
  }
}
```

- `version` - schema version; must be `1`. The server rejects a file written
  for a different schema instead of misapplying it.
- `revision` - non-negative integer bumped by the server on every save. The
  running game only re-applies values when it sees a revision it has not
  applied yet, so `revision` must never go backwards.
- `updated_at` - ISO-8601 UTC string or `null`.
- `values` - exactly the five keys below.

## Key contract

| Key | Default | Allowed range | Unit | Consumed by |
| --- | --- | --- | --- | --- |
| `player_speed` | 200 | 80 - 360 | px/s | `scripts/gameplay/coop_player.gd` (Bob and Joe) |
| `camera_merge_distance` | 430 | 250 - 650 | px | `scripts/camera/split_screen_rig.gd` (merges to shared view at or below) |
| `camera_split_distance` | 510 | 300 - 850 | px | `scripts/camera/split_screen_rig.gd` (splits above) |
| `target_distance_m` | 4.0 | 2.5 - 5.0 | m | `scripts/gameplay/glass_frame.gd` (ideal carry span) |
| `glass_tolerance_m` | 1.0 | 0.2 - 2.0 | m | `scripts/gameplay/glass_frame.gd` (safe band = target ± tolerance) |

Invariants enforced by the server:

- every value is a finite number (JSON `true`/`false` are not numbers);
- every value is inside its allowed range;
- `camera_split_distance` is strictly greater than `camera_merge_distance`
  (otherwise the camera would flicker between modes).

The glass safe band is derived, not stored: `min_distance_m =
target_distance_m - glass_tolerance_m`, `max_distance_m = target_distance_m +
glass_tolerance_m`. The HUD warning band reads the same tolerance from the
glass frame.

## HTTP API

`tools/dashboard/server.py` (default `http://127.0.0.1:8765`) exposes:

- `GET /api/game-tuning` - returns the normalized file. A missing file returns
  the defaults. An invalid file returns HTTP 500 with
  `{"error": "invalid game tuning file: ..."}`.
- `POST /api/game-tuning` - body `{"values": { ...all five keys... }}`.
  Extra or missing keys return HTTP 400, as do non-numeric values,
  out-of-range values, and split distance not greater than merge distance.
  A successful save returns `{"ok": true, "version", "revision",
  "updated_at", "values"}`.

Both routes are loopback-only, and POST also rejects a cross-origin request.
The server never accepts a partial `values` object: send all five keys.

## Running game

`GameTuning` (`scripts/gameplay/game_tuning.gd`, autoload in
`project.godot`) polls the API once per second and emits `settings_changed`
with a copy of the values. Consumers keep their scene/export values until the
first successful poll, so the game still runs with no dashboard server.
The client merges a payload over its built-in defaults, ignores non-numeric
entries, and only applies a payload whose revision is newer than the last
applied one. Bounds and the split/merge invariant are enforced by the server.
Point the game at a non-default port with the `MUSEUM_DASHBOARD_URL`
environment variable (for example `http://127.0.0.1:8766`).

## Keeping the copies in sync

The same keys, defaults and bounds appear in five places:

1. `config/game_tuning.json` - saved values;
2. `tools/dashboard/server.py` - `TUNING_DEFAULTS` and `TUNING_LIMITS`
   (authoritative validation);
3. `scripts/gameplay/game_tuning.gd` - `DEFAULTS`;
4. `tools/dashboard/index.html` - slider `min`/`max`/`step` and labels;
5. `tools/dashboard/app.js` - `TUNING_DEFAULTS` and `TUNING_FIELDS`.

When changing a key, default or bound, update all five and re-run the import
plus a headless level. Do not add keys on one side only: the POST endpoint
rejects anything but the exact five keys.

## Troubleshooting

- `invalid game tuning file: ...` (HTTP 500): fix or delete
  `config/game_tuning.json`; the server will not overwrite a file it cannot
  validate.
- HTTP 400 on save: read the message - it names the bad key or invariant.
- Game does not react: the dashboard server must be running on the URL the
  game polls; check `MUSEUM_DASHBOARD_URL`, and remember that values are only
  re-applied when the revision increases (a restored/older file is ignored
  until the game restarts or the revision is bumped).
