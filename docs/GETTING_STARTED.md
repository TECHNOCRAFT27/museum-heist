# Getting started

## Prerequisites

- **Godot 4.7 or newer** — `project.godot` targets 4.7 (`config/features`) with the `gl_compatibility` renderer, so the Compatibility renderer is enough.
- **Python 3** — only for the local dashboard (`tools/dashboard/server.py`).
- **Node.js / `npx`** — only if you use an MCP client with the Godot MCP toolkit (see below).
- **Git** — for version control (first-push steps at the bottom).
- Optional, for Web export: Godot **export templates** for 4.7 (**Project → Install Export Templates** in the editor).

## Opening the project

1. Clone/copy this project folder.
2. In Godot, choose **Import** (or **Edit**) and select the project's `project.godot`.
3. Let the editor finish importing resources on first open.
4. The main scene is `scenes/ui/main_menu.tscn` (also set as `run/main_scene` in `project.godot`, and mirrored in `project.config.json`).

Project metadata (name, engine version, layout, levels, agents, dashboard, exports) is summarised in [`../project.config.json`](../project.config.json).

## MCP toolkit note

- The editor addon `addons/godot_mcp_toolkit` is already enabled in `project.godot` (`editor_plugins` + the `MCPRuntimeServer` autoload).
- `.mcp.json` at the project root is already configured for MCP clients: it launches `@npgamedev/godot-mcp-server@1.1.2` via `npx`. No setup is needed beyond having Node.js/`npx` available if your client uses it.

## First run

1. Press **F5** (run project) — the main menu should open.
2. Start a level and check the controls:
   - Bob: `W` / `A` / `S` / `D`
   - Joe: Arrow keys `↑` `←` `↓` `→`
3. Press **F6** while a level scene (e.g. `scenes/levels/museum.tscn`) is open to run just that scene while testing.
4. If the editor reports missing resources after a folder move, see [STRUCTURE.md](STRUCTURE.md) → *Moving files*.

## Using the agents and dashboard

- **Agents** live in `../agents` (project-root `agents/`): `atlas` (Lead), `nova` (Gameplay Programmer), `pixel` (Level Designer), `prism` (Artist/Props), `echo` (UI/UX), `sentinel` (QA). Give an agent its role's work area (e.g. gameplay scripts to `nova`, levels to `pixel`) and let `atlas` coordinate.
- **Dashboard**:

  ```bash
  python3 tools/dashboard/server.py
  ```

  Then open <http://localhost:8765> (`tools/dashboard/index.html`, port `8765`).

## Git: first push (instructions only)

Run these yourself from the project root — they are not run for you:

1. Confirm `.gitignore` ignores `.godot/` and `build/` (generated editor cache and export output must never be committed).
2. Initialise and make the first commit:

   ```bash
   git init
   git add .
   git status            # sanity-check: no build/ or .godot/ files staged
   git commit -m "Initial Museum Heist project"
   ```

3. Point at your remote and push (default branch `main`):

   ```bash
   git branch -M main
   git remote add origin <your-remote-url>
   git push -u origin main
   ```

4. Afterwards, commit in small, focused changes and re-check `git status` before pushing.
