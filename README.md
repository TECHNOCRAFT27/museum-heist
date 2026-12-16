# Museum Heist (test)

A 2-player co-op carry puzzle in Godot: Bob and Joe jointly carry the glass frame — keep its tilt inside safe limits and reach the target distance without breaking the glass.

## Features

- 2-player local co-op on one keyboard: Bob (WASD) and Joe (Arrow keys)
- Shared carry of a glass frame, with tilt limits and glass collision detection (`glass_frame`, `glass_collision_detector`)
- Mission flow: main menu, mission HUD, result overlay, and a settings store
- Shared camera for co-op play (`shared_camera`)
- Three levels: Museum, Playground, and Test (`scenes/levels/`)
- Godot MCP toolkit addon (`addons/godot_mcp_toolkit`) and a local project dashboard (`tools/dashboard/`)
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
    └── dashboard/
```

See [docs/STRUCTURE.md](docs/STRUCTURE.md) for where new files belong and naming rules.

## Agent team

Agent definitions live in `../agents` (the `agents/` folder at the project root):

| Agent | Role |
| --- | --- |
| `atlas` | Lead |
| `nova` | Gameplay Programmer |
| `pixel` | Level Designer |
| `prism` | Artist/Props |
| `echo` | UI/UX |
| `sentinel` | QA |

## Dashboard

```bash
python3 tools/dashboard/server.py
```

Then open <http://localhost:8765> (entry point: `tools/dashboard/index.html`, port `8765`).
Each desk also shows live Herdr state (`herdr idle/working · w2:pN`, workspace `game-agents` — Herdr is our multiplexer, tmux is not used; see `tools/herdr/README.md`).

## Export (Web)

The `Web` preset in `export_presets.cfg` exports to `build/web/index.html`. Requires Godot export templates for 4.7 installed via the editor (**Project → Install Export Templates**), then **Project → Export → Web**.

## Contributing / next steps

- Follow the layout and naming rules in [docs/STRUCTURE.md](docs/STRUCTURE.md); keep `snake_case` file names and move `.uid` files together with their `.gd`/`.tscn`.
- Don't commit generated output (`build/`, `.godot/`).
- Next steps: playtest the carry/tilt feel in all three levels, then wire any missing menu/HUD states found during QA.
