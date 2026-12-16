# QA Report Round 2 — Playtest Smoke

- **Date:** 2026-12-16 (snapshot ~19:57–20:09)
- **Agent:** Sentinel (QA) — owns `tests/**`; no game code fixed, no game file touched
- **Engine:** Godot `4.7.2.stable.arch_linux.ed1daf0bf`
- **Scope:** project import, headless load of the menu and all three levels, full
  capture of SCRIPT ERROR/WARNING, mission-flow logic (code read + scripted
  runtime probe), prior-known-issue spot checks
- **Not covered:** interactive play (keyboard/gamepad feel, menu→museum click
  transition), visual/audio polish, exported web build
- **Snapshot caveat:** the working tree was dirty and being edited by other
  agents during this pass (`git status`). Results apply to the tree as of
  ~19:57–20:09. Re-run on a committed tree for a reproducible baseline.

## Commands

```bash
godot --headless --path . --import
godot --headless --path . res://scenes/ui/main_menu.tscn     --quit-after 180
godot --headless --path . res://scenes/levels/museum.tscn    --quit-after 180
godot --headless --path . res://scenes/levels/playground.tscn --quit-after 180
godot --headless --path . res://scenes/levels/test.tscn      --quit-after 180
godot --headless --path . res://tests/review_probe.tscn      # 4 runs
godot --headless --path . res://tests/mission_smoke.tscn     # new this round
```

## Results

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| S1 | `godot --headless --path . --import` | **PASS** | Exit `0`; no SCRIPT ERROR/WARNING. Only MCP Toolkit notices. |
| S2 | Main menu loads headless | **PASS** | Exit `0`; log = engine banner + MCP lines only. |
| S3 | Museum level loads headless | **PASS** | Exit `0`; no SCRIPT ERROR/WARNING. |
| S4 | Playground level loads headless | **PASS** | Exit `0`; no SCRIPT ERROR/WARNING. |
| S5 | Test level loads headless | **PASS** | Exit `0`; no SCRIPT ERROR/WARNING. |
| S6 | SCRIPT ERROR/WARNING capture across all runs | **PASS** | Zero matches (MCP/RID noise excluded). A deliberately bad scene path *does* log `ERROR: Failed loading scene`, so the clean logs are real loads, not skipped runs. Note: Godot exits `0` even on a failed scene load, so PASS is judged from the log, not the exit code. |
| S7 | `tests/review_probe.tscn` full suite | **FLAKY** | 4 runs: failures `2, 0, 2, 0`. The only failing lines are the two Tab camera-toggle checks (`review_probe.gd:99-100`). See QA2-1. |
| S8 | `tests/mission_smoke.tscn` (new) | **PASS** | 12/12 checks; exit `0`. |

### Mission flow (M-checks)

Code: win requires **both** players in `ExitZone` **and** glass `CARRYING`
(`scripts/gameplay/mission_controller.gd:80-87`); failure is one-shot
(`:90-103`); `ExitZone` mask `2` (`scenes/levels/museum.tscn:621-624`) matches the
players' layer `2` (`scenes/actors/player.tscn:10`); overlay wired at
`museum.tscn:641-642`. Runtime checks come from `tests/mission_smoke.tscn`:

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| M1 | Museum wires Bob/Joe/Glass/ExitZone/MissionController | **PASS** | All nodes resolve. |
| M2 | ExitZone sees the players' physics layer | **PASS** | `exit_mask=2 bob_layer=2 joe_layer=2`. |
| M3 | Win needs both players in ExitZone | **PASS** | Bob alone in the exit → `IN_PROGRESS`, `completed=0`. |
| M4 | Win needs glass `CARRYING` | **PASS** | Both players in the exit with a forced `DROPPED` glass → no completion; restoring `CARRYING` → completion. |
| M5 | Delivery completes at mid-height (old StandD repro) | **PASS** | `completed=1`, `COMPLETED`, glass still `CARRYING`, no scenery hit. |
| M6 | Completion fires exactly once (re-entry) | **PASS** | `completed=1` after leaving and re-entering. |
| M7 | Real overstretch fails the mission exactly once | **PASS** | `failed=1`, reason `OVERSTRETCH`, glass `BROKEN`. |
| M8 | Exit entry after failure cannot complete | **PASS** | `completed=0`, status stays `FAILED`. |
| M9 | Result overlay receives both mission signals | **PASS** | `museum.tscn:641-642` connections present. |

## Defects

| ID | Severity | Finding | Repro | Owner |
|----|----------|---------|-------|-------|
| QA2-1 | minor (flaky, not root-caused) | In `tests/review_probe.tscn` the Tab camera-toggle checks fail intermittently: `auto=true` and mode stays `split_vertical` after the injected Tab press. Could be `ui_focus_next` (Tab is also the focus action) swallowing the key, or input-injection timing in the probe. Not yet proven to be a game bug. | `for i in 1 2 3 4; do godot --headless --path . res://tests/review_probe.tscn \| grep -E '^FAIL\|PROBE_RESULT'; done` → ~half the runs show the two FAIL lines. | Nova (camera/input); Sentinel hardens the probe |
| QA2-2 | minor | Exit flags go asymmetric after the mission ends: `_on_exit_body_entered` early-returns on a terminal mission, but `_on_exit_body_exited` keeps updating flags, so `bob_in_exit`/`joe_in_exit` can disagree with where players actually stand (debug/HUD drift only). | Read `scripts/gameplay/mission_controller.gd:56-72`; after completion, leave the zone with one player → that flag clears, the other never re-enters the update path. | Nova (mission logic) |
| QA2-3 | minor (playability risk) | Carrying the glass into the exit chamber is very constrained. The vertical line through the 120 px south opening is blocked by `SharpEdgeHazardB` (x 560-840) and `PillarB` (x 840-920, y 200-400): the headless run at `x=816` fails with `ENVIRONMENT hit=Walls`. A static SAT probe found 335 legal diagonal poses (e.g. player inside `(926,66)`, outside `(664,302)`, 3.52 m glass distance), so it is not impossible, but entry requires threading a diagonal and was not proven by continuous play. | Teleport Bob to `(816,100)` and Joe to `(816,540)`; the glass breaks on `Walls`. Compare with the legal pose above. | Pixel (level layout) + Nova (gameplay) |
| QA2-4 | nit | A win can be recorded on the same physics tick the glass would break: `MissionController` is processed before `Glass` (`process_physics_priority = 1`), and `_check_win` only inspects the current `carry_state`. | Code: `mission_controller.gd:49-53,80-87` vs `glass_frame.gd:106,131`. Hard to hit interactively; no runtime repro. | Nova |

No blocker, no major defects in this round.

## Prior findings status

- `tests/REVIEW.md` major #1 (StandD collider inside `ExitZone`): **FIXED**.
  `ShapeStandD` is now at `(1040,260)` (`museum.tscn:342`) and M5 completes at
  mid-height with the collision detector active.
- `tests/REVIEW.md` minors #2/#3 (shared-camera re-enter every frame, forced
  vertical axis): **FIXED** in `scripts/camera/split_screen_rig.gd:209-223`
  (early return when merging is impossible; current axis preserved).
- `tests/REVIEW.md` minors #4-#11: **not re-verified** this round (outside the
  smoke scope).

## Recommendations

1. **Nova:** root-cause QA2-1 (is Tab consumed by GUI focus?) and QA2-2, then
   ping Sentinel for a retest.
2. **Pixel/Nova:** play the museum entry interactively and confirm the glass can
   be carried into the exit chamber without a guaranteed environment failure
   (QA2-3).
3. Keep `tests/mission_smoke.tscn` in CI: it runs in seconds and locks in the
   win/fail invariants (exit detection, CARRYING guard, one-shot completion).
