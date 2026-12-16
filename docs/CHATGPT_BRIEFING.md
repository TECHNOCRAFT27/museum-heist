# Briefing for ChatGPT — Museum Heist (paste everything below into ChatGPT)

---

Hi ChatGPT. I'm building a game with an AI coding agent and I want you to be my
design/concept advisor. Below is the complete current state of the project.
Please first summarise your understanding, then help me with the open
questions at the end. Don't contradict the "current build" facts — if you
suggest changes, mark them as proposals.

## 1. The game in one paragraph

**Museum Heist** is a 2-player same-keyboard co-op carry puzzle in Godot.
Bob and Joe jointly carry a fragile glass frame across a museum room to an
exit zone. They must stay a target distance apart (not too far, not too
close), tilt/route the glass around obstacles without touching them, and
both reach the exit with the glass intact. If the glass fails, the mission
fails. It's a cooperation/communication game: neither player can carry the
glass alone or see the whole room in split-screen mode.

## 2. Tech facts (current build)

- Engine: **Godot 4.7.2**, renderer `gl_compatibility`, Forward+ feature set
  recorded in project features. Web export preset exists
  (single-threaded, `build/web/index.html`, currently git-ignored).
- Repo (public): https://github.com/TECHNOCRAFT27/museum-heist — branch
  `main`, tagged `v0.1.0`. `CHANGELOG.md` tracks changes.
- Godot MCP toolkit addon is installed (`addons/godot_mcp_toolkit`) and the
  project has `.mcp.json` configured, so an OpenCode agent can drive the
  editor.
- Run: open `project.godot` in Godot, F5 runs `scenes/ui/main_menu.tscn`
  (main menu → Museum level).

## 3. Exact gameplay mechanics (from the code — trust these numbers)

- Scale: **100 px = 1 m**. Room is 1152×648 px = 11.52 × 6.48 m.
  Players are circles radius 20 px (0.4 m wide), speed 200 px/s = 2 m/s.
  No gravity (top-down floating movement), players collide with world
  walls/obstacles only — not with each other, not with the glass.
- Controls: **Bob = WASD**, **Joe = Arrow keys** (local co-op, one keyboard).
- The glass frame stretches between the players' grip points (stops 20 px
  from each player centre). Its **span** is measured in metres:
  - target span **4.0 m**, safe band **3.0–5.0 m** (gap = span − 4.0 m,
    tolerance ±1.0 m). Panel/readout colour: green SAFE, yellow TOO_CLOSE,
    red TOO_FAR.
  - gap > +1.0 m → **OVERSTRETCH** failure; gap < −1.0 m → **COMPRESS**
    failure. Failure runs a state chain (OVERSTRETCHED/COMPRESSED →
    DROPPED → BROKEN) exactly once, then carrying stops. Players are
    never moved/corrected by the glass logic.
  - Glass touching walls/obstacles (museum level has a detector using the
    glass footprint) → **ENVIRONMENT** failure, same drop→break chain.
- Win: **both** players inside the ExitZone area **and** glass state =
  CARRYING. A mission timer counts up; result overlay shows completion or
  the specific failure reason and time, with Restart / Main Menu.
- Flow: Main Menu → Museum mission → Result Overlay (restart or menu).
  A settings store persists one toggle (`show_control_hints`, user:// cfg).

## 4. Levels

- `scenes/levels/museum.tscn` — the real level: start area at the bottom,
  exit top-right, pillars/stands as obstacles, full mission controller,
  HUD, glass–environment collision detector, cameras below.
- `scenes/levels/playground.tscn` — sandbox: Bob/Joe/glass + one pillar,
  no mission controller/detector (glass can still gap-fail).
- `scenes/levels/test.tscn` — old scratch movement test only.

## 5. Cameras (just built — important)

- **Shared camera** (`scripts/gameplay/shared_camera.gd`): one Camera2D
  following the Bob–Joe midpoint, padding 150×120 px, zoom clamped
  0.72–1.08, clamped to room bounds. Keeps both players in frame.
- **Split-screen camera** (`scenes/camera/split_screen_rig.tscn` +
  `scripts/camera/split_screen_rig.gd` / `split_player_camera.gd`):
  **on by default** in Museum and Playground. Two SubViewports share the
  root World2D (assigned at runtime via `world_2d`), so the world exists
  once — left half follows Bob, right half follows Joe, divider line in
  the middle. Each follow camera adds velocity look-ahead, room-bounds
  clamping, and zooms out as the pair separates (floored so the view
  never shows empty overscan above/below the room).
  **Tab** (`toggle_camera_mode`) switches split ⇄ shared (Museum).
  HUD layers sit above both halves. Best experienced in a landscape
  16:9 window.

## 6. Code map (where things live)

```
scenes/levels/    museum / playground / test scenes
scenes/actors/    player.tscn (shared Bob/Joe body)
scenes/props/     glass_frame.tscn
scenes/camera/    split_screen_rig.tscn
scenes/ui/        main_menu / mission_hud / result_overlay
scripts/gameplay/ bob.gd joe.gd coop_player.gd glass_frame.gd
                  glass_collision_detector.gd mission_controller.gd
                  shared_camera.gd
scripts/camera/   split_screen_rig.gd split_player_camera.gd
scripts/ui/       main_menu.gd mission_hud.gd result_overlay.gd settings_store.gd
assets/{sprites,audio,shaders,models,reference}/   (mostly empty, ready for art)
docs/             GAME_DESIGN.md + gameidea.svg (the design board, below)
tools/dashboard/  virtual-office web dashboard (dev tooling)
tools/herdr/      agent terminal setup (dev tooling)
agents/           AI agent team charters (dev tooling)
```

## 7. The original design board (`docs/gameidea.svg`, transcribed in the repo)

My hand-drawn Inkscape board says:

- Core loop: "Bob can move forward and backward; Joe can turn left or
  right" (tank-style intention — **not** how the build moves today; see
  open questions), "cooperate together to move the glass frame", deliver
  it A→B without breaking, avoid sharp edges/obstacles.
- Gap rules: gap positive (too far apart) → drop the glass, it breaks;
  gap negative (too close) → smash, it breaks; else play.
- Screens: separate **Bob POV** and **Joe POV** panels (this became the
  split-screen camera above). Players drawn as big circle head + body
  (red Bob, yellow Joe), with collision boxes for both players and the
  glass frame.
- HUD ideas not yet in the build: a **compass**, a "200 m away from drop
  point" distance readout, a switch-control/position widget, and a
  prominent **gap-between-players meter**.
- Future ideas on the board ("if time allow"): traps that break the
  glass, Minecraft-like mobs (creeper, zombies, skeleton). Not planned
  in detail yet.
- A top-down **map layout** sketch that the current levels loosely follow.

## 8. Art / audio status (honest)

- All visuals are programmer placeholders: coloured circles/pennies for
  players, polygon rectangles for walls/obstacles, a coloured line panel
  for the glass. **No real sprites, textures or audio yet** — the folders
  in `assets/` are ready and I'm about to create assets/references.
- The design board's character look (circle head + body, red/yellow) is
  the intended direction to extract sprites from.

## 9. My AI dev-team setup (so you know how the game gets built)

- I work in **OpenCode** (coordinator) with **Herdr** as the terminal
  multiplexer (tmux is deliberately not used). Six named agent panes in a
  Herdr workspace `game-agents`: **Atlas** (lead/coordinator), **Nova**
  (gameplay programmer — owns `scripts/gameplay/**`, `scripts/camera/**`),
  **Pixel** (level designer — `scenes/levels/**`), **Prism**
  (artist/props — `scenes/props/**`, `assets/sprites|shaders|models/**`),
  **Echo** (UI/UX — `scenes/ui/**`, `scripts/ui/**`), **Sentinel**
  (QA/tests). Charters live in `agents/<id>.md`.
- A **Virtual Office dashboard** (`tools/dashboard/`, port 8765) shows the
  six agents as desks; it re-fetches live Herdr state every 3 seconds
  (visible countdown) next to simulated task progress.
- Version control: small focused commits on `main`, tagged releases,
  CHANGELOG kept; generated `.godot/` and `build/` are never committed;
  `snake_case` file names; `.uid` files travel with their scripts/scenes
  when files move.

## 10. Open questions I'd like your help with

1. **Movement model:** the board intends tank controls (Bob forward/back,
   Joe turn left/right) but the build has free top-down movement for
   both. Which is better for a two-person glass-carry game, and how
   would you design it (including on one keyboard)?
2. **Difficulty/fairness:** with a 4.0 m target and ±1.0 m break tolerance
   at 2 m/s, is the gap window fun or frustrating? Suggest tuning or
   telegraphing (warnings before break, grace time, tilt mechanic?).
   Note: the board/original concept mentions keeping glass *tilt* inside
   safe limits, but the current build measures distance/gap, not tilt —
   how should tilt and gap relate?
3. **Split-screen vs shared:** when players separate, split-screen hides
   the partner and the glass ends. Ideas to keep cooperation readable
   (off-screen indicators, edge arrows, dynamic zoom/merge)?
4. **Level/art direction:** from the map sketch and museum theme, suggest
   level progression (more rooms, sharp-edge hazards, stands/pillars),
   and an art direction for extracting sprites from the board's
   circle-head characters.
5. **Not-yet-built board items:** compass, distance-to-drop readout,
   switch-control widget, traps/mobs — which are worth building, in
   what order?
6. **Audio:** no audio exists yet. What would you add first (glass
   stress creaks, proximity warnings, win/lose stingers)?

## 11. How to work with me

- Explain concepts simply first, then give details — I iterate by trying
  things in the editor.
- When you propose a change, say which file/scene it touches (use the map
  in §6) and whether it's design-only or needs code.
- Keep the exact numbers in §3 unless you're proposing a retune (Q2).
- If I paste a screenshot or the dashboard later, treat the code facts
  above as ground truth over anything you infer from images.

Thank you! Please start by summarising the game back to me in a few lines,
then take question 1 (movement model).
