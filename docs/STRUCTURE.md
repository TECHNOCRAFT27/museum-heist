# Project structure

Final layout (see `project.config.json` → `layout`):

```text
scenes/{levels,ui,actors,props}
scripts/{gameplay,ui}
config/
assets/{sprites,audio,shaders,models,reference}
tools/dashboard
agents
docs
build/   (generated, git-ignored)
addons/
```

## Before → after mapping

| Before | After |
| --- | --- |
| `script/` | `scripts/{gameplay,ui}/` (split by concern: gameplay logic vs. UI/menu/HUD scripts) |
| `level/` (`museum.tscn`, `playground.tscn`, `test.tscn`) | `scenes/levels/` |
| `ui/` (`main_menu.tscn`, `mission_hud.tscn`, `result_overlay.tscn`) | `scenes/ui/` |
| `actors/` (`player.tscn`) | `scenes/actors/` |
| `props/` (`glass_frame.tscn`) | `scenes/props/` |
| `game reference/` | `assets/reference/` |
| `asset/` (empty) | removed |
| `scence/` (empty, misspelled) | removed |
| — | `assets/{sprites,audio,shaders,models,reference}` for non-scene content |
| — | `tools/dashboard/` (dashboard entry + server), `agents/`, `docs/` |

Main scene after the move: `res://scenes/ui/main_menu.tscn` (was `res://ui/main_menu.tscn`).

## Where new files go

| Kind of file | Location |
| --- | --- |
| Level scenes | `scenes/levels/` |
| Camera rigs / split-screen | `scenes/camera/`, `scripts/camera/` |
| Menu/HUD/overlay scenes | `scenes/ui/` |
| Character/actor scenes | `scenes/actors/` |
| Prop scenes (e.g. the glass frame) | `scenes/props/` |
| Gameplay scripts (movement, carry, mission logic, camera) | `scripts/gameplay/` |
| UI scripts (menu, HUD, overlays, settings) | `scripts/ui/` |
| Images/sprites | `assets/sprites/` |
| Audio | `assets/audio/` |
| Shaders | `assets/shaders/` |
| 3D models | `assets/models/` |
| Reference material, mockups, notes for art | `assets/reference/` (not loaded by the game); the design board is `docs/gameidea.svg` + transcription in `docs/GAME_DESIGN.md` |
| Third-party/editor addons | `addons/` (e.g. `addons/godot_mcp_toolkit/`) |
| Dashboard and dev tools | `tools/dashboard/` |
| Agent definitions | `agents/` |
| Documentation | `docs/` |
| Export output | `build/` (generated — never hand-edit, never commit) |
| Runtime-tunable game settings | `config/` (validated JSON; do not store secrets) |

## Naming

- Files: `snake_case` — e.g. `glass_frame.gd`, `mission_hud.tscn`.
- Node names, scene root names, and `class_name`s: `PascalCase` — e.g. `GlassFrame`, `MissionHud`.
- Keep a script and its scene sharing a base name next to each other in purpose (scripts under `scripts/…`, scenes under `scenes/…`) rather than inventing a second name.

## Never commit

- `build/` — generated export output (e.g. `build/web/`).
- `.godot/` — local editor/import cache.
- OS/editor droppings (e.g. `.DS_Store`, `*.tmp`).

Check `.gitignore` covers `build/` and `.godot/` before the first commit.

## Moving files: `res://` paths and `.uid` files

- Prefer moving/renaming inside the Godot editor (FileSystem dock): Godot rewrites `res://` references in scenes, scripts, and `project.godot` (e.g. `run/main_scene`) automatically.
- If a file is moved on disk instead, search the project for its old `res://…` path and update every reference (`grep -r "res://old_path"`), then reopen the project and check for missing-resource errors.
- `.uid` files travel with their file: `foo.gd` + `foo.gd.uid`, and `foo.tscn` + `foo.tscn.uid` if present. Never delete, rename independently, or hand-edit a `.uid` — they are how Godot keeps stable references across moves.
- After a move, run the project once and confirm the main scene and levels load with no missing-resource errors.
