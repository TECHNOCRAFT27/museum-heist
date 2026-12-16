# Changelog

All notable changes to this project are recorded here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
version numbers follow [Semantic Versioning](https://semver.org/) once
`1.0.0` is reached — until then minor bumps may break compatibility.

## [Unreleased]

### Fixed

- Mission exit occupancy flags now stay accurate when players enter after the
  mission has already completed or failed; terminal signals remain one-shot.

### Added

- Finished the Virtual Office infinite board: empty-canvas mouse/touch panning,
  pointer-anchored wheel zoom, keyboard pan/zoom, visible zoom/reset/fit-all and
  confirmed reset-board controls, persisted widget geometry and viewport, and
  fit/reset packing that avoids widget overlap. Resize and widget controls no
  longer leak pointer events into canvas panning.

- Added a procedural polished-marble gallery floor shader, applied to Museum and Playground, plus seamless velvet-carpet and museum-wallpaper vector textures for room dressing.

### Added

- Blueprint-style dashboard workspace with freely navigable canvas, pointer-centered zoom, overview-map hover/scroll navigation, right-button panning, left-drag node placement, snap grid, connectable widget nodes, and a selected-node inspector.
- Improved board fit scale and varied card accent colors; added live panel/link/layout context in its toolbar.

### Changed

- Restricted dashboard API reads and writes to loopback clients, tightened
  game-tuning and Herdr dispatch input checks, and documented route behavior
  plus the server-side-only OpenAI key requirement. AI compilation and model
  listing require `OPENAI_API_KEY`; other dashboard controls work without it.

- Dashboard now has validated live controls for player speed, camera merge /
  split distance, glass target and safe tolerance; a running Godot game polls
  changes through the local GameTuning autoload.
- Added a user-clicked Herdr task dispatch, model-priority controls for the
  light/standard/heavy freelancer chains, and a bilingual English/Hindi prompt
  compiler connected to the OpenAI Responses API on the local Python server.
- The chain runner now passes its selected OpenCode model into each temporary
  session. Added a project intent-compiler skill and researched tools shortlist
  in `docs/TOOLS_RECOMMENDATIONS.txt`.
- Updated project metadata, dashboard setup docs, and README for API and tuning
  configuration.
- Started a storybook 2.5D visual pass: Bob and Joe now use painted PNG
  sprites, and a collision-backed museum pedestal prop is ready for levels.
- Dashboard seed roster now covers all 11 agents and migrates missing agents
  into older saved state without resetting existing tasks.
- Museum pillars now have raised bevel faces for visible faux-3D depth;
  dashboard cards are constrained to grid cells to prevent overlap.
- Dashboard now has a browser full-screen toggle and a responsive auto-tile
  mode that can switch back to saved manual widget sizing and order.
- Every dashboard widget can now be resized from any edge or corner. Edge
  resizing supports width-only or height-only changes; corner resizing changes
  both, and sizes persist between visits.
- Dashboard starts in Auto tile by default; compact panels pack into available
  grid space, and long Task board columns scroll inside a bounded panel.
- Moved the fourth display stand off the direct exit carry line; verified the
  complete museum review probe with zero failures.

- Added a modular museum prop sprite set: exhibit pedestal, velvet rope,
  gallery plaque, and security sensor.

- README now links the project briefing and handoff and lists HR in the
  agent roster.

- Co-op camera is now dynamic and collaboration-first: merges to the
  shared camera when players are close (≤430 px), auto-splits past
  510 px with the split axis (side-by-side vs stacked) following the
  dominant separation direction, and each split half zooms out to fit
  both players + the glass. Tab toggles auto mode / forced shared.
  Playground gained a SharedCamera for merge mode; default clear colour
  now matches the room background so zoom overscan blends in.

### Changed

- Canonical copy of the design board is now `docs/gameidea.svg`
  (transcribed in `docs/GAME_DESIGN.md`); removed the duplicate scan
  from `assets/reference/` (same artwork, only Inkscape metadata differed).

### Added

- Split-screen co-op camera (`scenes/camera/split_screen_rig.tscn`,
  `scripts/camera/`): Bob and Joe each get a half-screen follow camera
  (two SubViewports sharing one World2D — players, glass and physics
  exist once). Enabled by default in the Museum and Playground levels;
  **Tab** (`toggle_camera_mode`) switches to/from the shared camera.
  Per-player cameras add velocity look-ahead, room-bounds clamping and
  separation zoom-out limited so the view never overscans the room height.

## [0.1.0] - 2026-12-16

First versioned release, published to GitHub:
<https://github.com/TECHNOCRAFT27/museum-heist>

### Added

- Virtual Office dashboard (`tools/dashboard/`): top-down office with six
  agent desks, live monitors, task board, activity log and controls
  (assign / pause / mark done / reset day), served by a stdlib-only
  Python server on port 8765.
- Dashboard live refresh: Herdr state re-fetched every 3 seconds with an
  on-screen 3-2-1 countdown, progress bar and last-updated timestamp;
  `Cache-Control: no-store` so the UI is never a stale copy.
- Six game-dev agents with charters, roster and shared state
  (`agents/`): atlas (Lead), nova (Gameplay Programmer), pixel (Level
  Designer), prism (Artist/Props), echo (UI/UX), sentinel (QA).
- Herdr workspace `game-agents` for the agents: one named `opencode`
  terminal pane per agent (`tools/herdr/`). Herdr is the project
  multiplexer — tmux is not used.
- `project.config.json`: machine-readable project/layout/game/agents/
  dashboard/export configuration.
- Docs: `README.md`, `docs/STRUCTURE.md`, `docs/GETTING_STARTED.md`.

### Changed

- Project layout cleaned up: `script/` → `scripts/{gameplay,ui}/`,
  `level/`, `ui/`, `actors/`, `props/` → `scenes/{levels,ui,actors,props}/`,
  `"game reference/"` → `assets/reference/`; all `res://` references
  rewritten and verified with `godot --headless --import` and a headless run.
- Empty placeholder folders (`asset/`, `scence/`) removed; proper
  `assets/{sprites,audio,shaders,models,reference}/` and `tests/` created.

### Infrastructure

- Initial Git repository (`main` branch); GitHub remote
  `TECHNOCRAFT27/museum-heist`.
- `.gitignore` expanded: `.godot/` and generated `build/` output (web
  export) are never committed.
