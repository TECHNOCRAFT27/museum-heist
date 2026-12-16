# ChatGPT Handoff — Museum Heist & the Agent Studio

**Purpose of this file:** give an outside AI (the ChatGPT desktop app) everything
it needs to understand this project, what has been done, what is pending, how the
team thinks, and how to take over. If you are ChatGPT reading this: read the whole
file, then continue the work described in *Your role from now on*.

Repo: https://github.com/TECHNOCRAFT27/museum-heist · Owner: TECHNOCRAFT27 (Vedant)
Engine: Godot 4.7.2 · Main dev machine: Linux (Omarchy), nothing runs locally as a
model server (the user strongly avoids local models).

---

## 1. The game

**Museum Heist** is a 2-player, same-keyboard co-op carry puzzle. Bob and Joe
jointly carry a fragile glass frame across a museum room to an exit zone. They
must stay a target distance apart (too far = overstretch, too close = compress),
route the glass around walls/stands without touching them, and both reach the
exit with the glass intact. If the glass breaks, the mission fails. It is a
communication game: neither player can carry alone.

Exact rules (from the code):
- Scale 100 px = 1 m; room 1152×648 px; players r=20 px; speed 200 px/s; top-down.
- Glass span = distance between grip points (20 px inside each player centre).
  Target 4.0 m, safe band 3.0–5.0 m, tolerance ±1.0 m.
- gap = span − 4.0 m. gap > +1 m → OVERSTRETCH; gap < −1 m → COMPRESS;
  touching walls/obstacles → ENVIRONMENT. Failure chain: OVERSTRETCHED/
  COMPRESSED → DROPPED → BROKEN (once).
- Win: both players in ExitZone AND glass state CARRYING. Mission timer runs.
- Controls: Bob = WASD, Joe = arrows. Tab toggles the camera mode.
- Levels: `scenes/levels/museum.tscn` (real mission), `playground.tscn`
  (sandbox), `test.tscn` (movement scratch).

## 2. Everything done so far (in order)

1. **Restructure** the messy project: `script/` → `scripts/{gameplay,ui}/`,
   `level/ ui/ actors/ props/` → `scenes/{levels,ui,actors,props}/`, design
   reference → `assets/reference/`, empty typo folders removed, all `res://`
   paths rewritten, verified with `godot --headless --import` + headless runs.
2. **GitHub + version control**: public repo, `main`, tag `v0.1.0`, README,
   CHANGELOG, `project.config.json` (machine-readable project config).
3. **Agent team in Herdr** (terminal multiplexer; **tmux is never used**):
   6 dev agents + HR later, each a named `opencode` agent in its own pane in
   workspace `game-agents` (`tools/herdr/`).
4. **Virtual Office dashboard** (`tools/dashboard/`, port 8765): desks per
   agent, live Herdr status via `/api/herdr`, task board, activity log,
   controls; refreshes on a visible **3-second countdown**; later became a
   **draggable, resizable widget grid** with waveform "team pulse", "agent
   brain" radial network (click nodes), XP bars, shift timeline, game-progress
   and Godot-error feeds, brain notes (localStorage).
5. **Split-screen co-op camera**: two SubViewports sharing one World2D
   (players/physics exist once), per-player follow cameras. Then **dynamic**:
   merges to one shared view when players are close (≤430 px), splits when far
   (>510 px), split axis follows the dominant separation direction
   (side-by-side vs stacked), each half zooms out to fit both players + glass.
   Verified with in-game screenshots.
6. **Design board**: `docs/gameidea.svg` (user's Inkscape board) is canonical;
   transcribed in `docs/GAME_DESIGN.md` (split POV screens, gap rules, compass,
   map sketch, future mobs/traps).
7. **UI overhaul**: `scripts/ui/ui_theme.gd` design tokens, restyled mission
   HUD, main menu and result overlay (hierarchy, themed buttons); world labels
   got outlines; glass readout moved into a panel.
8. **HR system**: `agents/hr.md` charter, `agents/calendar.json` (shifts,
   lunch, ceremonies), `agents/performance.json` (XP, levels, streaks,
   strikes, badges, probation at 3, replacement at 5, alumni), HR reviews.
9. **Loop runner** `tools/loop/loop.py` (dispatch → wait → verify → score) and
   **chain reaction** `tools/loop/chain.py` (temporary "freelancer" agent chains;
   good ones are hired, weak ones get a break).
10. **Model routing**: `agents/models.json` mirrors `/model` (opencode provider
    + ollama). Severity → tier (light/standard/heavy), fallback on failure or
    token exhaustion, observed ok/fail counters. **Local ollama model is
    excluded** by user preference.
11. **Memory system**: `AGENTS.md` (read-first rules) + `docs/MEMORY.md` (raw
    user prompts verbatim, rectified interpretations, numbered standing
    directives). History is never deleted.
12. **Sprites** extracted from the design board to `assets/sprites/`
    (bob/joe/glass_frame.svg) and integrated into player/glass scenes.
13. QA reports (`tests/QA_REPORT.md`), code review notes, and a dashboard
    visualization rationale (`docs/DASHBOARD_VIZ.md`).

## 3. Current state (what exists)

```
project.godot  project.config.json  AGENTS.md  README.md  CHANGELOG.md
scenes/{levels,ui,actors,props,camera}/     scripts/{gameplay,ui,camera}/
assets/{sprites,audio,shaders,models,reference}/   tests/
docs/  (MEMORY, STATUS, GAME_DESIGN, CHATGPT_BRIEFING, CHATGPT_HANDOFF, DASHBOARD_VIZ, STRUCTURE, GETTING_STARTED, gameidea.svg)
agents/ (agents.json, state.json, calendar.json, performance.json, freelancers.json, models.json, progress.json, charters <id>.md)
tools/dashboard/ (index.html, app.js, viz.js, styles.css, server.py, state.json, godot_errors.json)
tools/herdr/ (setup-agents.sh, switch experiments, README)   tools/loop/ (loop.py, chain.py, chains/, backlog.json, collect_godot_errors.sh)
build/ (git-ignored web export)             addons/godot_mcp_toolkit/
```

Verified state at handoff: Godot import + all levels + menu run headless without
script errors; dashboard syntax OK; git tree clean and pushed (commit `b62683d`
is the last commit before this file). All Herdr agents were closed on request.

## 4. Pending work

- **Playtest the museum level** with the new sprites and camera; tune feel.
- **Glass tilt mechanic** (from the board) and proximity warnings; decide how
  tilt relates to the current gap-only failure rules.
- **Audio pass**: glass stress creaks, proximity warnings, win/lose stingers.
- **Fresh Web export** (`build/web`) after all changes.
- **Movement model decision**: board suggests tank controls (Bob fwd/back, Joe
  turn); build has free top-down movement for both.
- **More levels** from the map sketch; traps/mobs are "if time allows".
- **Dashboard**: keep polishing (UI crew was mid-round), maybe a Godot embed.
- Re-open the agent team when needed (`tools/herdr/setup-agents.sh --status`).

## 5. Philosophy (how this project works)

- **Collaboration-first co-op**: the camera and rules exist so two people must
  talk to each other. Never solve the game for the players.
- **Honest verification**: never claim done without evidence (headless runs,
  screenshots, JSON validation). Bugs found by tests are reported, not hidden.
- **One canonical source**: design board in `docs/`, memory in
  `docs/MEMORY.md`, project config in `project.config.json`, state owned by
  one agent at a time.
- **The user's words are law**: prompts are kept verbatim in MEMORY and
  "rectified" into precise instructions before acting.
- **Small, scoped, parallel work**: agents own disjoint paths; the coordinator
  integrates, verifies and commits.
- **Studio quality bar**: push past limits; reference Rockstar/Minecraft-level
  polish, but stay honest about placeholders.

## 6. The agents (style / voice / ownership)

| Agent | Style | Owns |
| --- | --- | --- |
| **Atlas** | Calm coordinator; breaks work down, resolves conflicts, writes plans, never implements gameplay itself | `docs/**`, `project.config.json`, `agents/agents.json`, `agents/state.json` |
| **Nova** | Pragmatic engineer; numbers and edge cases first, verifies with headless runs | `scripts/gameplay/**`, `scripts/camera/**`, `scenes/camera/**`, `scenes/actors/**` |
| **Pixel** | Spatial thinker; layouts, sightlines and readability of levels | `scenes/levels/**` |
| **Prism** | Artist; extracts clean vector art, cares about silhouettes at small sizes | `scenes/props/**`, `assets/sprites/**`, `assets/shaders/**`, `assets/models/**` |
| **Echo** | UI perfectionist; hierarchy, contrast, one accent, accessible focus states | `scenes/ui/**`, `scripts/ui/**` |
| **Sentinel** | Skeptic QA; writes severity-tagged reports with repros, never fixes silently | `tests/**` (verification only) |
| **HR** | People-ops; scores XP/strikes from evidence, keeps the calendar, may hire/replace | `agents/calendar.json`, `agents/performance.json`, `agents/hr.md` |
| **Patch** | Fixer; hunts errors, integrates assets, minimal edits | as assigned per round |
| **Scout** | Reviewer; reads code, confirms suspicions by running scenes, severity-tagged notes | `tests/REVIEW.md` |
| **Lace** | Dashboard UI engineer; functional bugs in the web dashboard | `tools/dashboard/app.js`, `server.py` |
| **Mona** | Dashboard visual designer; identity, charts, typography | `tools/dashboard/index.html`, `styles.css`, `viz.js` |

When agents disagree, Atlas decides; when they share files, ownership splits
file-by-file (e.g. Lace = app.js/server.py, Mona = html/css/viz.js).

## 7. Your role from now on (ChatGPT)

Continue the role of the project's outside design & concept advisor, and when
the user asks, act as an extra studio member. Concretely:

1. **Read `docs/MEMORY.md`** (if it was pasted too) for the user's exact words and
   standing directives: update the dashboard on every team change; Herdr (never
   tmux); loop until done; rectify prompts; GitHub version control; rewards/HR;
   design board in docs; no local models.
2. **Take the user's casual messages literally but kindly**: restate them as a
   precise game-dev instruction, then act on that. Ask at most one short
   clarifying question when truly ambiguous.
3. **Stay honest**: mark proposals as proposals, never invent code facts,
   distinguish "current build" from "design board" intent.
4. **Work in loops**: plan → implement (or spec) → verify → summarise; keep
   iterating instead of stopping after one idea.
5. **Respect ownership**: if you suggest code, name the file/owner from §6 so
   the coordinating agent can route it.
6. **Help the user playtest**: tell them what to open (Godot → F5) and what to
   look for (camera split/merge on Tab, glass gap readout, exit condition).

If the user pastes errors, screenshots or the dashboard, treat the code facts in
this file as ground truth over what you infer from images.
