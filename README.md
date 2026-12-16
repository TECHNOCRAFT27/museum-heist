# Museum Heist (test)

**GitHub:** <https://github.com/TECHNOCRAFT27/museum-heist> · **Version:** 0.1.0 — see [CHANGELOG.md](CHANGELOG.md)

A 2-player co-op carry puzzle in Godot: Bob and Joe jointly carry the glass frame — keep its tilt inside safe limits and reach the target distance without breaking the glass.

## Features

- 2-player local co-op on one keyboard: Bob (WASD) and Joe (Arrow keys)
- Shared carry of a glass frame, with tilt limits and glass collision detection (`glass_frame`, `glass_collision_detector`)
- Mission flow: main menu, mission HUD, result overlay, and a settings store
- Dynamic co-op camera (`split_screen_rig`): players close together share one full-screen camera; when they spread out it **auto-splits** (side-by-side or stacked, following how they spread) with each half zoomed out to keep both players and the glass in view for collaboration. **Tab** toggles auto mode / forces the shared camera (`shared_camera`)
- Three levels: Museum, Playground, and Test (`scenes/levels/`)
- Original design board: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md) + [`docs/gameidea.svg`](docs/gameidea.svg)
- Godot MCP toolkit addon (`addons/godot_mcp_toolkit`) and a local project dashboard (`tools/dashboard/`)
- Live local dashboard controls for player speed, co-op camera thresholds, and glass carry tolerance
- Hindi/English/Hinglish idea compiler backed by a user-triggered OpenAI Responses API request
- Web export preset (`Web` → `build/web/index.html`)

## Controls

Defined as input actions in `project.godot`:

| Player | Up | Down | Left | Right |
| --- | --- | --- | --- | --- |
| Bob | `W` (`bob_up`) | `S` (`bob_down`) | `A` (`bob_left`) | `D` (`bob_right`) |
| Joe | `↑` (`joe_up`) | `↓` (`joe_down`) | `←` (`joe_left`) | `→` (`joe_right`) |

## Run in Godot 4.7+

1. Install Godot 4.7 or newer (see [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)).
2. Open `project.godot` in Godot — the project uses the `gl_compatibility` renderer.
3. Run the main scene (`scenes/ui/main_menu.tscn`), e.g. with **F5** (run project) or **F6** (run current scene) after opening a level.

Machine-readable project metadata lives in [`project.config.json`](project.config.json).
For a concise project history and current handoff, see
[`docs/CHATGPT_BRIEFING.md`](docs/CHATGPT_BRIEFING.md) and
[`docs/CHATGPT_HANDOFF.md`](docs/CHATGPT_HANDOFF.md).

## Folder structure

```text
.
├── project.config.json
├── project.godot
├── README.md
├── addons/
│   └── godot_mcp_toolkit/
├── agents/
├── assets/
│   ├── audio/
│   ├── models/
│   ├── reference/
│   ├── shaders/
│   └── sprites/
├── build/                  # generated, git-ignored
├── docs/
├── scenes/
│   ├── actors/
│   ├── levels/
│   ├── props/
│   └── ui/
├── scripts/
│   ├── gameplay/
│   └── ui/
└── tools/
    ├── dashboard/
    └── herdr/
```

See [docs/STRUCTURE.md](docs/STRUCTURE.md) for where new files belong and naming rules.

## Agent team

Agent definitions live in [`agents/`](agents/README.md). Each agent also runs live as a named `opencode` pane in the Herdr workspace `game-agents` (Herdr is our multiplexer — tmux is not used; see [`tools/herdr/README.md`](tools/herdr/README.md)):

| Agent | Role |
| --- | --- |
| `atlas` | Lead |
| `nova` | Gameplay Programmer |
| `pixel` | Level Designer |
| `prism` | Artist/Props |
| `echo` | UI/UX |
| `sentinel` | QA |
| `hr` | People operations |

## Dashboard

```bash
python3 tools/dashboard/server.py
```

Then open <http://localhost:8765> (entry point: `tools/dashboard/index.html`, port `8765`).
The dashboard is dynamic, not static: it re-fetches live Herdr state **every 3 seconds** with a visible 3-2-1 countdown, progress bar and last-updated timestamp in the header. Each desk shows its agent's real terminal state (`herdr idle/working · w2:pN`) next to the simulated task progress. Start agent panes with `tools/herdr/setup-agents.sh --orient` from inside Herdr.

To enable the prompt compiler, provide `OPENAI_API_KEY` in the environment
that starts `server.py` (optionally set `OPENAI_MODEL`; default `gpt-6-luna`).
The key stays on the Python server and is not saved in the browser or project.
See [`tools/dashboard/README.md`](tools/dashboard/README.md) for live controls
and [`docs/TOOLS_RECOMMENDATIONS.txt`](docs/TOOLS_RECOMMENDATIONS.txt) for
skills, MCP server, and repository recommendations.

## Export (Web)

The `Web` preset in `export_presets.cfg` exports to `build/web/index.html`. Requires Godot export templates for 4.7 installed via the editor (**Project → Install Export Templates**), then **Project → Export → Web**.

## Version control

- Remote: <https://github.com/TECHNOCRAFT27/museum-heist> (`origin`, branch `main`).
- Workflow: work on `main` in small, focused commits; push after each verified change (`git add -A && git commit -m "..." && git push` — but first check `git status` so generated files stay out).
- Never commit generated output: `.godot/` and `build/` are git-ignored (web export artifacts live in `build/web/` locally only).
- `tools/dashboard/state.json` is the dashboard's live state file: use **Reset day** in the dashboard (or `git checkout -- tools/dashboard/state.json`) to return it to the seeded state before committing.
- Releases are tagged (`git tag v0.1.0 && git push origin v0.1.0`) and recorded in [CHANGELOG.md](CHANGELOG.md); keep `project.version` in `project.config.json` in sync with the tag.

## Contributing / next steps

- Follow the layout and naming rules in [docs/STRUCTURE.md](docs/STRUCTURE.md); keep `snake_case` file names and move `.uid` files together with their `.gd`/`.tscn`.
- Don't commit generated output (`build/`, `.godot/`).
- Next steps: playtest the carry/tilt feel in all three levels, then wire any missing menu/HUD states found during QA.
