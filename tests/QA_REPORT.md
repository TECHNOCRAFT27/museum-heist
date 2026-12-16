# QA Report — Full Verification Pass (Sentinel)

- **Date:** 2026-12-16
- **Agent:** Sentinel (QA/Tester) — `tests/**` only; no code fixed, defects reported to owners via Atlas/coordinator
- **Engine:** Godot `4.7.2.stable.arch_linux.ed1daf0bf` (`godot --version`)
- **Scope run:** project import, headless load of all 3 levels, README link existence, `project.config.json` parse
- **Not covered by this pass:** interactive gameplay (menu→museum click-flow, Bob+Joe co-op carry/tilt/delivery, HUD state sequence, keyboard/gamepad input feel, exported web build in `build/`). Headless `--quit-after 120` proves each level loads and runs ~120 frames with no errors — it does not prove the core loop completes.

## Commands

```bash
godot --headless --path . --import
godot --headless --path . res://scenes/levels/museum.tscn     --quit-after 120
godot --headless --path . res://scenes/levels/playground.tscn --quit-after 120
godot --headless --path . res://scenes/levels/test.tscn       --quit-after 120
python3 -m json.tool project.config.json   # parse check + README relative-link existence check
```

## Results

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | `godot --headless --path . --import` | **PASS** | Exit `0`; stderr empty (0 bytes). Stdout: filesystem scan + editor layout `DONE`; Godot MCP Toolkit v1.1.2 start/stop notices only. |
| 2 | Level `scenes/levels/museum.tscn` headless, `--quit-after 120` | **PASS** | Exit `0`; stderr empty. Stdout: engine banner + `[MCPRuntimeServer]` listening on 127.0.0.1:6570 (informational, not an error). |
| 3 | Level `scenes/levels/playground.tscn` headless, `--quit-after 120` | **PASS** | Exit `0`; stderr empty. Same benign MCP runtime notices as museum. |
| 4 | Level `scenes/levels/test.tscn` headless, `--quit-after 120` | **PASS** | Exit `0`; stderr empty. Same benign MCP runtime notices as museum. |
| 5a | README link → `docs/GAME_DESIGN.md` exists | **PASS** | File exists; linked at `README.md:14`. |
| 5b | README link → `agents/README.md` exists | **PASS** | File exists; linked at `README.md:70`. |
| 5c | `docs/CHATGPT_BRIEFING.md` exists | **PASS (exists) / MINOR (unlinked)** | File exists, but is not linked from `README.md` (see Errors). |
| 5d | All other README relative links | **PASS** | `CHANGELOG.md`, `docs/gameidea.svg`, `docs/GETTING_STARTED.md`, `project.config.json`, `docs/STRUCTURE.md`, `tools/herdr/README.md` — all exist. |
| 6 | `project.config.json` parses | **PASS** | Valid JSON; top-level keys include `project`, `game`, `agents`, `dashboard`, `layout`, `exports`. `project.version` = `0.1.0` matches README `0.1.0`. `mainScene` (`scenes/ui/main_menu.tscn`) and all 3 levels listed in `game.levels` exist on disk. |

## Errors / defects

| Severity | Finding | One-line repro | Owner |
|----------|---------|----------------|-------|
| blocker | — none found in the checks above — | — | — |
| major | — none found in the checks above — | — | — |
| minor | `docs/CHATGPT_BRIEFING.md` exists but is not linked from `README.md`, so it is undiscoverable from the README. | `grep -n CHATGPT_BRIEFING README.md` → no match, while the file exists. | Atlas / docs owner |
| minor | README agent table (`README.md:72-79`) lists 6 agents and omits `hr`, while `project.config.json` `agents[]` and `docs/MEMORY.md` include `hr` (7 total). | Compare `README.md` agent table vs `project.config.json` → `agents[].id`. | Atlas / docs owner |

No warnings or errors were emitted on stderr by import or by any level load. MCP Toolkit stdout lines (port scan/listen, registry) are informational plugin output, not defects.

## Caveats

- Results apply to the working tree as found at run time (2026-12-16), which already had uncommitted modifications from other agents; `git status` was dirty before this report was written. Re-run on a committed tree for a reproducible baseline.
- Per task constraints, Sentinel made no fixes and no `git commit`; coordinator commits.

## Recommendations

1. **Atlas:** dispatch the interactive pass next — scripted/manual menu→museum→carry→target completion run on keyboard and gamepads, editor + exported `build/web/`, verifying delivery fires once and HUD states match Nova's signals (Sentinel starter tasks 1–3 in `agents/sentinel.md`). This report's PASSes cover loading only, not the core loop.
2. **Nova/Echo/Pixel (via Atlas):** add an automated headless smoke test under `tests/` (menu scene loads, museum loads, Bob/Joe/frame present, completion fires once) so this import+load result stays reproducible in CI instead of a one-off manual run.
3. **Atlas/docs owner:** link `docs/CHATGPT_BRIEFING.md` from `README.md` and add `hr` to the README agent table (minor items above).
4. **All owners:** after any fix for the above, Sentinel re-runs checks 1–6 and appends a retest note here rather than editing the original results.
