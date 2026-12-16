# Code review — co-op camera & gameplay (Scout)

- **Reviewer:** Scout (code reviewer, newly hired)
- **Date:** 2026-12-16, snapshot 16:40 IST
- **Scope:** `scripts/camera/split_screen_rig.gd`, `scripts/camera/split_player_camera.gd`,
  `scripts/gameplay/shared_camera.gd`, `scripts/gameplay/glass_frame.gd`,
  `scripts/gameplay/mission_controller.gd` (plus the level wiring they depend on).
- **Engine:** Godot `4.7.2.stable.arch_linux.ed1daf0bf`

> **Snapshot caveat.** Other agents were editing the same files while this review ran
> (`split_player_camera.gd`, `glass_frame.gd` and its scene changed mid-review). Findings below
> are against the snapshot above; earlier transient mismatches (glass scene `Panel` = `Sprite2D`
> vs script typing it `Polygon2D`) were already fixed by the time of the final runs. All 3 levels
> load and run 120 frames with **0 script errors and 0 warnings** at this snapshot.

## How it was checked

```bash
godot --headless --path . --import
godot --headless --path . res://scenes/levels/{museum,playground,test}.tscn --quit-after 120
godot --headless --path . res://tests/review_probe.tscn    # 46 PASS / 1 FAIL
```

`tests/review_probe.gd` drives a real museum instance: camera mode transitions, hysteresis,
axis flips, Tab input while split, glass failure paths, double-failure attempts and mission
terminal states. It is a review artifact, not a CI test (the one FAIL is the known stand/exit
overlap below).

## Findings

### Major

1. **The exit chamber's stand collider sits inside the delivery zone, so a normal carry-in breaks
   the glass instead of completing the mission.**
   - Location: `scenes/levels/museum.tscn:198-200` (`ShapeStandD`, 70x70 at `(1040, 120)`) vs
     `scenes/levels/museum.tscn:292-297` (`ExitZone`, 520x120 at `(850, 100)`).
   - Repro: put both players in the exit at the natural mid-height line (e.g. `(700,100)` and
     `(1090,100)`). Probe result: `glass=BROKEN reason=ENVIRONMENT hit=Walls mission=FAILED`.
   - The same delivery at `y=60` (above the stand) completes, so the win is reachable but the
     obvious path is a guaranteed mission failure.
   - Suggested fix: move the stand out of the exit zone (or shrink/reposition `ExitZone` to the
     clear band above `y≈85`). If the stand is intentional, document the "carry over it" route.
   - Owner: level design (Pixel) + gameplay.

### Minor

2. **`_enter_shared()` re-runs every frame when auto mode is off and no shared camera exists.**
   - Location: `scripts/camera/split_screen_rig.gd:154-157` + `:196-209`.
   - Repro: level without `shared_camera_path`, press Tab. Each frame toggles `Stage.visible`
     false→true and re-runs `_relayout()`.
   - Suggested fix: in the `not _auto` branch (or `_enter_shared`), return early when
     `_shared_camera == null` and the rig is already split.

3. **`_enter_shared()` with no shared camera always forces `SPLIT_VERTICAL`, discarding a
   horizontal split.**
   - Location: `scripts/camera/split_screen_rig.gd:203-209`.
   - Repro: no shared camera, players separated vertically (stacked halves), press Tab twice.
   - Suggested fix: only default to `SPLIT_VERTICAL` when the current mode is `SHARED`;
     otherwise keep the current split axis.

4. **Unused parameter `force_split_check` in `_evaluate()`.**
   - Location: `scripts/camera/split_screen_rig.gd:151`.
   - Repro: read the signature; every caller's argument is ignored.
   - Suggested fix: remove the parameter or use it.

5. **`SharedCamera._desired_zoom()` has no zero-size viewport guard (inconsistent with
   `SplitPlayerCamera`).**
   - Location: `scripts/gameplay/shared_camera.gd:76-79` vs `scripts/camera/split_player_camera.gd:118-122`.
   - Repro: put the shared camera in an unsized `SubViewport` for one frame → `fit` = 0 → zoom
     snaps to `min_zoom` instead of staying at `max_zoom`.
   - Suggested fix: return `max_zoom` when `viewport_size.x/y <= 0`, mirroring the split camera.

6. **Freed player references are not detected (`== null` does not catch a freed instance).**
   - Location: `scripts/camera/split_player_camera.gd:50,87`, `scripts/gameplay/shared_camera.gd:48-49,65-66`.
   - Repro: free `Bob` at runtime while carrying → next `global_position` access errors.
   - Suggested fix: use `is_instance_valid(_target)` / `is_instance_valid(_partner)`.
   - Not reachable today (players are never freed), listed as hardening.

7. **Exit flags go asymmetric after the mission ends.**
   - Location: `scripts/gameplay/mission_controller.gd:56-72`.
   - `_on_exit_body_entered` returns once the mission is terminal, but `_on_exit_body_exited`
     keeps updating flags. After completion, `bob_in_exit`/`joe_in_exit` can be stale/false while
     a player is still standing in the zone (debug/HUD drift).
   - Suggested fix: guard both handlers with `status == IN_PROGRESS`, or update both freely.

8. **`mission_failed` can be emitted from `_ready()` before sibling HUD/overlay nodes are ready.**
   - Location: `scripts/gameplay/mission_controller.gd:43-44`.
   - Repro: start a level whose glass is already `BROKEN` → `_fail()` fires `mission_failed`
     during `_ready`, while `ResultOverlay` (later sibling) has uninitialized `@onready` members.
   - Unreachable today (`carry_state` always starts `CARRYING`), defensive.
   - Suggested fix: `call_deferred` the emission or guard `is_node_ready()` on listeners.

9. **`get_collision_footprint()` / `get_debug_state()` dereference `_bob`/`_joe` although
   `_ready()` may leave them null.**
   - Location: `scripts/gameplay/glass_frame.gd:313-314, 323-333`.
   - Repro: break `bob_path`; the error is pushed, then any debug/detector call crashes on null.
   - Suggested fix: null guard and return an empty footprint / partial debug dict.

10. **Unguarded `pixels_per_meter` division.**
    - Location: `scripts/gameplay/glass_frame.gd:157`.
    - Repro: set `pixels_per_meter = 0` in the inspector → `distance_m` becomes `inf` and the
      glass fails instantly.
    - Suggested fix: `hold_distance / maxf(pixels_per_meter, 0.001)` (or add `@export_range`).

11. **Glass sprite geometry hardcodes a 100 px half-width.**
    - Location: `scripts/gameplay/glass_frame.gd:163-167`.
    - Repro: swap `assets/sprites/glass_frame.svg` for a different width → grip diamonds no
      longer sit under the hold markers.
    - Suggested fix: derive the scale from `_panel.texture.get_width()` (or a named constant).

## Fixed by me (trivial)

Both in `scripts/camera/split_screen_rig.gd`, verified with the probe afterwards:

- `:100-105` (`_ready`) — the opening mode was never enforced. Starting close to each other left
  `_mode = SHARED` with `Stage.visible = true` (split containers shown over the shared view), and
  in a level without `SharedCamera` it left **no current camera at all** until the players walked
  more than `split_distance` apart. Now `_enter_shared()` runs when `_evaluate()` opens in shared
  mode, which hides the stage and falls back to split mode when merging is impossible.
- `:267-280` (`_set_half`) — assigning `SubViewport.size` while the parent
  `SubViewportContainer.stretch` is enabled is rejected by the engine
  (`Can't change the size of a SubViewport ...`, 2 warnings per relayout). The assignment now only
  happens when stretch is off; the container drives the viewport size otherwise. Warning count
  after the fix: 0.

## Checked and found solid

- Failure is one-shot: double `report_environment_collision()`, and a gap failure after an
  environment failure, each produce exactly one `failure` signal and `failure_count == 1`.
- `MissionController` emits `mission_failed` once and never after `mission_completed`; completion
  is once and re-entry cannot complete twice.
- The failure phase chain reaches `BROKEN` and stops physics; no repeated events afterwards.
- Split/shared hysteresis (merge 430 / split 510) and axis dominance flips behave as documented.
- Tab reaches the rig while split (input is not captured by the SubViewport halves).
- Players spawned already inside `ExitZone` are detected on the first physics frame.
- `SplitPlayerCamera` handles zero-size viewports and non-`CharacterBody2D` targets safely.

---

# Review round 2 - tuning, floor shader, player sprites

- **Reviewer:** reviewer agent (this round)
- **Date:** 2026-12-16 ~20:05 IST
- **Engine:** Godot `4.7.2.stable.arch_linux.ed1daf0bf`
- **Scope:** `scripts/gameplay/game_tuning.gd`, `materials/gallery_floor.tres` +
  `assets/shaders/gallery_floor.gdshader`, sprite integration in
  `scripts/gameplay/coop_player.gd` / `scenes/actors/player.tscn`, and the
  level `Background` polygons that consume the floor material.

> **Snapshot caveat.** Other agents were editing the tree throughout this review
> (`glass_frame.gd`, `game_tuning.gd`, `coop_player.gd`, the floor shader, `museum.tscn`,
> sprites, dashboard). One import even caught `glass_frame.gd` mid-write with a transient
> parse error that was gone a minute later. Findings are pinned to these hashes
> (`sha256`, first 12 chars): `game_tuning.gd 98e58c8bb436`, `coop_player.gd 9fe73fd73c2d`,
> `gallery_floor.gdshader d1940dcba55b` before my fix / `af2d45603406` after,
> `player.tscn de121f576431`, `museum.tscn 4b225c4ff03f`, `playground.tscn 04ddaa253182`,
> `glass_frame.gd 756c9ad24f3a`.

## How it was checked

```bash
godot --headless --path . --import
godot --headless --path . res://scenes/levels/{museum,playground,test}.tscn --quit-after 180
godot --headless --path . res://tests/review_probe.tscn                      # 0 failures
MUSEUM_DASHBOARD_URL=http://127.0.0.1:8799 godot --headless --path . res://tests/_review_probe_uv_tuning.tscn
MUSEUM_DASHBOARD_URL=nonsense godot --headless --path . res://scenes/levels/museum.tscn --quit-after 150
```

The last two used a throwaway probe and a stub `/api/game-tuning` server (first response delayed
1.5 s so the 1 s poll overlaps an in-flight request). Both were deleted after the runs.

## Findings

### Major

1. **The gallery-floor shader never receives meaningful UVs from the level `Polygon2D`, so the
   whole marble/grout/inlay/sheen pattern is invisible (flat dark floor).**
   - File + area: `assets/shaders/gallery_floor.gdshader` (all `UV` terms: grid, variation, vein,
     sweep, vignette) used by `scenes/levels/museum.tscn` `Background` and
     `scenes/levels/playground.tscn` `Background` via `materials/gallery_floor.tres`.
   - Cause: `Polygon2D` only fills `ARRAY_TEX_UV` when it has a valid `texture`
     (`scene/2d/polygon_2d.cpp`); both `Background` nodes are untextured and have no `uv` array.
     The shader therefore gets `UV = (0, 0)` for every fragment. Porting the shader math to
     Python: with `UV=(0,0)` the output is the constant `(0.056, 0.062, 0.077)` for every pixel
     and every time value, while normalized UVs give per-tile variation
     (e.g. `(0.117, 0.128, 0.156)` at `(0.75, 0.6)`). The shader's own comment claimed the
     polygon supplies UVs - it does not.
   - Repro: `godot --headless --path . res://tests/_review_probe_uv_tuning.tscn` printed
     `PROBE floor: uv_points=0 texture=<Object#null>` for `Museum/Background`.
   - Fix: **applied** - the shader now derives the room coordinate in `vertex()`:
     `UV = VERTEX / room_size` with `uniform vec2 room_size = vec2(1152.0, 648.0)` (both rooms are
     1152x648 at the origin). If a level's background polygon changes size, set `room_size` on its
     material. Alternative: give `Background` a texture plus an authored `uv` array (note
     `Polygon2D` divides `uv` by the texture size). Pixel output cannot be verified headless
     (dummy renderer) - needs one editor/play check.

### Low

2. **A malformed `MUSEUM_DASHBOARD_URL` spams an engine error with backtrace every second.**
   - File + area: `scripts/gameplay/game_tuning.gd:38-44` (`_poll` ignores `HTTPRequest.request()`'s
     `Error` return).
   - Repro: `MUSEUM_DASHBOARD_URL=nonsense godot --headless --path . res://scenes/levels/museum.tscn --quit-after 150`
     → `ERROR: Invalid URL scheme: ''.` at `_parse_url`, from `_poll`, once per poll, forever.
   - Fix: capture the return value; on `ERR_INVALID_PARAMETER` warn once and stop polling (or
     validate the scheme once). Not applied - the file was under active edit in this round.

3. **Revision monotonicity assumes the tuning file never goes backwards.**
   - File + area: `scripts/gameplay/game_tuning.gd:55` (`next_revision <= revision`),
     `tools/dashboard/server.py:376` (revision = previous + 1), already documented as a known
     limitation in `docs/GAME_TUNING.md:29-31,105-108`.
   - Repro: run the game at revision 5, restore `config/game_tuning.json` (revision 0), move a
     slider → server writes revision 1; the running game ignores it until the revision exceeds 5
     or the game restarts.
   - Fix: key on `updated_at` as well, or reset the local revision when the payload values differ
     and the revision decreased. Low impact (dev-only reset scenario).

### Info

4. **`glass_tolerance_m` aliases both tolerance exports.**
   - File + area: `scripts/gameplay/glass_frame.gd:123-128` -
     `negative_tolerance_m = positive_tolerance_m` runs on every apply, including startup with
     defaults, so the two independently exported tolerances can never differ and
     `min_distance_m`/`max_distance_m` become derived values. The HUD already supports an
     asymmetric band (`mission_hud.gd:105-112`).
   - Repro: set `negative_tolerance_m = 0.5` on the Glass node → at runtime it is 1.0.
   - Fix: keep one tolerance by design and delete the extra exports, or add a
     `glass_tolerance_negative_m` key (requires updating all five tuning copies).

5. **Key-name consistency: passed.** `player_speed`, `camera_merge_distance`,
   `camera_split_distance`, `target_distance_m` and `glass_tolerance_m` match exactly in
   `game_tuning.gd`, `server.py`, `app.js`, `config/game_tuning.json` and `docs/GAME_TUNING.md`;
   every key has a consumer and no consumer reads an unknown key. No aliasing beyond finding 4.

6. **Doc drift.** `docs/GAME_TUNING.md:79-80` says the client requires every key before applying a
   payload, but `game_tuning.gd:57-64` now merges partial payloads over the defaults. Also
   `assets/sprites/README.md` listed walk-frame PNGs that did not exist at review time (they were
   generated during the review and no code referenced them yet).

## Checked and found solid

- **HTTPRequest state:** no misuse found. The busy guard on `get_http_client_status()` prevents
  overlapping requests; with the 1.5 s-delayed stub server and 1 s polling there was exactly one
  request in flight, one `settings_changed` emission for revision 3, and both players applied
  `player_speed` (321). The request is not re-entered from `request_completed`, and the timeout
  path cancels the timer.
- **Player sprite integration:** `bob_painted.png`, `joe_painted.png`, `bob.svg`, `joe.svg` all
  exist and import; museum/playground Bob and Joe are `player.tscn` instances with `bob.gd`/`joe.gd`
  overriding `action_prefix` before `super._ready()`; `Body` is a `Sprite2D` in every level, and
  the `centered/offset/scale` normalization matches the 100x100 painted pivots. No missing
  textures (the import produced zero asset errors).
- **player.tscn:** only nit - the fallback `Body` `offset = (-24, -22)` fits neither the 48x64
  `bob.svg` nor the 100x100 painted PNGs, but it is overwritten at runtime for both prefixes.
- All three levels run 180 frames with 0 script errors/warnings at this snapshot, and
  `tests/review_probe.tscn` reports `PROBE_RESULT failures=0`.
