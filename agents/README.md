# Agents — Godot Game Team

Six-agent roster for the museum-heist co-op game: **Bob & Joe carry a glass frame to the target**, entered from a main menu into the museum level. Every agent below is a *role a human can reassign or rename* — there is no hard-coded identity, only `agents/agents.json` + one charter file per agent.

## Team overview

| ID | Name | Role | Owns (final layout) | Avatar |
|---|---|---|---|---|
| `atlas` | Atlas | Lead Developer / Coordinator | `docs/**`, `project.config.json`, `agents/agents.json`, `agents/state.json`, `agents/*.md` | AT |
| `nova` | Nova | Gameplay Programmer | `scripts/gameplay/**`, `scenes/actors/**` | NV |
| `pixel` | Pixel | Level / Scene Designer | `scenes/levels/**` | PX |
| `prism` | Prism | Artist / Props & 2D Scene Artist | `scenes/props/**`, `assets/sprites/**`, `assets/shaders/**`, `assets/models/**` | PR |
| `echo` | Echo | UI/UX Designer | `scenes/ui/**`, `scripts/ui/**` | EC |
| `sentinel` | Sentinel | QA / Tester | `tests/**`, `build/**` (read-heavy checks only) | SN |

Final layout assumed everywhere: `scenes/{levels,ui,actors,props}`, `scripts/{gameplay,ui}`, `assets/{sprites,shaders,audio,models,reference}`, `tools/dashboard`, `agents`, `docs`, `build` (generated — **never hand-edit**).

Paths not owned above (`assets/audio/**`, `assets/reference/**`, `tools/dashboard/**`, `project.godot`, etc.) are unassigned: Atlas assigns them in a dispatch before anyone edits them. Sentinel's `build/**` ownership means *verify* build output, never hand-edit it.

## How to reassign or rename an agent

1. Edit `agents/agents.json`: change `name`, `role`, `color`, `avatarInitials`, `desk`, `responsibilities`, `ownsPaths`, `skills`, or `defaultTasks` for that agent's `id`. Keep `id` stable — state, dashboard, and dispatch history key off it.
2. Edit the matching charter `agents/<id>.md` so its "You are …" header, mission, and owns/never-touches lists match the new role.
3. If renaming the file too, rename `agents/<id>.md` to `agents/<new-id>.md` and update the `id` in `agents.json` and `agents/state.json`/`agents/state.example.json` in the same change.
4. To reassign responsibilities between agents, move the globs in `ownsPaths` and the matching sections in both charter files — never leave two agents owning the same path.
5. Optionally update `color`/`avatarInitials` so the dashboard shows the new identity.

## How a human dispatches work

In OpenCode, either:

- **Ask the coordinator (Atlas):** "Atlas, dispatch: <task>" — Atlas breaks it down, assigns the owning agent, and records it in `agents/state.json`.
- **Spawn a subagent with that role prompt:** use the agent's charter file literally as the role prompt (e.g. paste `agents/nova.md`), prefixed with a filled dispatch (see `agents/dispatch-template.md`).

Copy-paste template: `agents/dispatch-template.md` (Task, Agent, Context files, Acceptance criteria, Deadline/notes).

## Herdr terminals (live panes)

Each agent also runs as a named `opencode` agent in the Herdr workspace
`game-agents` (see `tools/herdr/README.md`): atlas `w2:p1`, nova `w2:p2`,
pixel `w2:p3`, prism `w2:p4`, echo `w2:p5`, sentinel `w2:p6` at setup time.
Herdr — not tmux — is our multiplexer. Dispatch work with
`herdr agent prompt <name> "..."`; the dashboard's `/api/herdr` endpoint
shows each pane's live idle/working/blocked state.

## State files, and how the dashboard uses them

There are two state files that must be kept consistent:

- **`agents/state.json`** — the human/agent-edited **mirror**. Agents update their own entry (`status`, `currentTask`, `progress`, `updatedAt`) and append to `activity[]` as they work. This is the file a human watches by hand. `agents/state.example.json` is the same shape, pre-filled with starter tasks — copy it over `state.json` to reset.
- **`tools/dashboard/state.json`** — the dashboard's own **persistence** (its runtime/session state, managed by the dashboard under `../tools/dashboard/`). The dashboard persists there; it must not hand-edit `agents/state.json` silently, and agents must not edit the dashboard's file.

Dashboard contract (in `../tools/dashboard/`):

- Reads **`agents/agents.json`** for the roster: names, roles, colors, initials, desks, responsibilities, owned paths.
- Reads **`agents/state.json`** for live `status` / `currentTask` / `progress` / `updatedAt` per agent and renders `activity[]` as the feed.
- Writes its own runtime persistence to **`tools/dashboard/state.json`** only.
- If dashboard state and `agents/state.json` disagree, `agents/state.json` wins for display; Atlas reconciles and re-syncs the dashboard file.

Status values used in both state files: `ready`, `working`, `blocked`, `reviewing`, `done`, `idle`. `updatedAt` is an ISO-8601 timestamp string or `null` (never started).

## Verify the roster files parse

```sh
python3 -c "import json; json.load(open('agents/agents.json')); json.load(open('agents/state.json')); json.load(open('agents/state.example.json')); print('ok')"
```

(Run from the repo root — the parent of `agents/`.)
