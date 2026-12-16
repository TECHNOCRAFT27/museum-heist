# Virtual Office Dashboard — Museum Heist co-op ("test")

A single-page control panel for the game-dev agents: Atlas (lead/coordinator),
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
| `GET /api/state`, `POST /api/state` | reads and persists dashboard task state; POST accepts a JSON object up to 1 MB |
| `GET /api/performance`, `/api/calendar`, `/api/freelancers`, `/api/progress` | reads the corresponding agent data JSON after checking it parses |
| `GET /api/godot_errors` | reads the dashboard's Godot error feed; returns an empty unavailable feed if absent |
| `GET /api/herdr` | reports named live Herdr agents, or an unavailable response if Herdr cannot run |
| `GET /api/game-tuning`, `POST /api/game-tuning` | reads and validates bounded game values; POST requires exactly the five tuning fields and split distance greater than merge distance |
| `GET /api/model-routing`, `POST /api/model-routing` | lists configured active OpenCode models and accepts one valid model in each light/standard/heavy tier |
| `POST /api/herdr/dispatch` | sends a prompt (1–8000 characters) only to a currently live named Herdr agent |
| `GET /api/ai/status`, `GET /api/ai/models` | reports whether the server has an OpenAI key and lists usable models when configured |
| `POST /api/ai/translate` | compiles a 1–8000 character English/Hindi/Hinglish idea using OpenAI Responses |

API requests are restricted to loopback clients, including state reads and
writes. The default server bind is `127.0.0.1`; keep it there. Do not use
`--host 0.0.0.0` on a public or shared network. The server does not return
`OPENAI_API_KEY` in any route response: it reads the key from its environment
and uses it only for server-to-OpenAI requests.

When served this way the dashboard loads `/api/state` on start and POSTs
(save debounced) on every change, so agents/external tools can read or write
`state.json` directly.

## Run without the server (file:// fallback)

Just open `index.html` in a browser (`file://…/tools/dashboard/index.html`).
The same roster and seed tasks are embedded in `app.js`, and state persists
to `localStorage`. Basic simulated task controls work offline. Live Herdr
dispatch, game tuning, model routing, and OpenAI prompt compilation require
`server.py`.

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
- **Visual board** — switches to the navigable whiteboard while retaining the
  office dashboard's widgets and controls.
- **Pan** — drag an empty canvas area with a mouse or touch. Widgets, controls,
  inputs, and resize handles do not start canvas panning.
- **Zoom** — use the wheel on desktop or the visible `+`, `−`, `Reset zoom`,
  and `Fit all` buttons on touch screens. Wheel zoom is anchored at the pointer.
  Focus the board and use arrow keys to pan, `+`/`-` to zoom, `0` to reset, and
  `F` to fit.
- **Move / resize** — drag a widget's ⠿ handle; keyboard focus plus arrow keys
  moves it. Resize from any of the eight labeled edge/corner handles, or focus
  a handle and use its arrow keys (Shift increases the step).
- **Reset board** — asks for confirmation, then clears saved widget positions,
  sizes, and viewport pan/zoom. Fit all packs widgets into a non-overlapping
  layout if saved positions overlap.
- **Auto tile / Manual layout** — auto tile arranges widgets in a responsive
  non-overlapping grid; manual layout restores your saved widget sizes and order.
- **Simulate work** (on by default) — working agents tick up progress over
  time and complete their tasks automatically; if the toggle is off, nothing
  advances on its own. Blocked/paused agents never tick.
- **Send task to Herdr** — sends a prompt to the selected live agent only after
  you click. If the idea compiler has produced a brief, that brief is sent.
- **Game tuning** — changes player speed, camera merge/split distances, glass
  target distance, and safe tolerance. A running desktop game polls the local
  server and applies changes within about one second.
- **Idea → clear task** — accepts English, Hindi, or Hinglish. It sends the
  entered prompt to OpenAI only after you click the compile button.
- **Agent chain models** — selects which available OpenCode model is tried first
  for light, standard, and heavy chain work. The chain runner passes that model
  into the new OpenCode session; fallback models remain configured.

State shape: `{ version, simulate, selectedAgentId, agents[], log[] }`, where
each agent is `{ id, name, role, color, status, currentTask, progress,
deskLabel, tasks[] }` and each task is `{ id, title, status }`.

## OpenAI connection

The browser never receives the OpenAI key. Without `OPENAI_API_KEY`, the rest
of the dashboard, state API, game tuning, model routing, and Herdr dispatch
remain usable; AI status reports `configured: false`, model listing explains
that a server key is needed, and prompt compilation returns HTTP 503. To enable
compilation and live OpenAI model listing, start the local server with
`OPENAI_API_KEY` in its environment. Optionally set `OPENAI_MODEL`; the default
is `gpt-6-luna`. The API key is separate from a ChatGPT subscription. The
dashboard checks key presence and retrieves model IDs from OpenAI only when
you request a refresh; it never places the key in browser storage or responses.

## Live game tuning

The server validates writes to `config/game_tuning.json`. The Godot
`GameTuning` autoload polls `http://127.0.0.1:8765/api/game-tuning` while the
game is running. Start the dashboard server first. The controls are bounded
and camera split distance must remain greater than merge distance. When using
a custom server port, set `MUSEUM_DASHBOARD_URL` (for example,
`http://127.0.0.1:8766`) in the environment that starts Godot.

See `docs/GAME_TUNING.md` for the five tuning keys, their defaults, allowed
ranges, and where each value is consumed.
