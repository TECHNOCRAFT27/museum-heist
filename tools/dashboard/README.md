# Virtual Office Dashboard — Museum Heist co-op ("test")

A single-page control panel for the 6 game-dev agents: Atlas (lead/coordinator),
Nova (gameplay), Pixel (levels/scenes), Prism (artist/props), Echo (UI/UX),
and Sentinel (QA). Top-down office with animated desks, a per-agent detail
panel, task controls, a 3-column task board, and an activity log. No CDNs or
external fonts — works fully offline.

## Run it (recommended)

```bash
cd tools/dashboard
python3 server.py            # then open http://localhost:8765
python3 server.py 9000       # positional port override
python3 server.py --port 9000 --host 0.0.0.0
```

The server is Python stdlib-only (`http.server`). It serves this folder and
exposes:

| Route | What it does |
| --- | --- |
| `GET /api/state` | returns `state.json` next to `server.py` |
| `POST /api/state` | replaces `state.json` with the posted JSON object |

When served this way the dashboard loads `/api/state` on start and POSTs
(save debounced) on every change, so agents/external tools can read or write
`state.json` directly.

## Run without the server (file:// fallback)

Just open `index.html` in a browser (`file://…/tools/dashboard/index.html`).
The same roster and seed tasks are embedded in `app.js`, and state persists
to `localStorage`. The `/api/state` calls fail silently in this mode — all
features still work.

## Files

- `index.html` — page layout (office, detail panel, controls, board, log)
- `styles.css` — dark office theme, desk animations, responsive layout
- `app.js` — vanilla JS: state, simulation tick, persistence
- `server.py` — stdlib server, port 8765 by default
- `state.json` — persisted state (same data as the embedded default in `app.js`)

## Controls

- **Assign task** — pick an agent, type a title, Add: the agent becomes
  `working` on that task (any previous in-progress task returns to backlog).
- **Pause / Resume** — pause the selected agent's current task or resume it.
- **Mark Done** — completes the selected agent's current task at 100% and,
  if a backlog task is queued, immediately starts the next one.
- **Reset day** — restores the seeded roster/tasks/log.
- **Full screen** — toggles browser full-screen mode for the whole dashboard.
- **Auto tile / Manual layout** — auto tile arranges widgets in a responsive
  non-overlapping grid; manual layout restores your saved widget sizes and order.
- **Simulate work** (on by default) — working agents tick up progress over
  time and complete their tasks automatically; if the toggle is off, nothing
  advances on its own. Blocked/paused agents never tick.

State shape: `{ version, simulate, selectedAgentId, agents[], log[] }`, where
each agent is `{ id, name, role, color, status, currentTask, progress,
deskLabel, tasks[] }` and each task is `{ id, title, status }`.
