# Herdr workspace — our multiplexer (not tmux)

We use [Herdr](https://herdr.dev) as the terminal multiplexer for multiple
agent terminals. **Do not use tmux for this project.** Every agent runs in
its own Herdr pane, so you can click between panes and interact with any
agent while the others keep working.

## Layout

Workspace `game-agents` (`w2`), one tab, 2×3 panes in the project root.
The coordinator session (this OpenCode pane, workspace `w1`) stays separate.

```
atlas  (w2:p1) | nova     (w2:p2)
pixel  (w2:p3) | echo     (w2:p5)
prism  (w2:p4) | sentinel (w2:p6)
```

`tools/herdr/panes.json` records the name → pane-id mapping created by the
setup script. Live state always comes from Herdr itself
(`herdr agent list`), never from that file.

## Setup / status

Run **inside a Herdr pane** (`HERDR_ENV=1`):

```bash
tools/herdr/setup-agents.sh            # create workspace + panes, start opencode agents
tools/herdr/setup-agents.sh --orient   # same, plus send each agent an orientation prompt
tools/herdr/setup-agents.sh --status   # list workspaces + live agents, change nothing
```

Setup is idempotent: if `game-agents` already exists it just lists it.

## Interacting with agents between panes

```bash
herdr agent list                       # who is idle/working/blocked, in which pane
herdr agent focus nova                 # jump the TUI focus to Nova's pane
herdr agent prompt sentinel "Playtest the co-op carry and report bugs only." --wait --timeout 300000
herdr agent prompt pixel "Lay out gallery 2 layout per agents/pixel.md"   # fire-and-forget, no --wait
herdr agent read echo --source recent-unwrapped --lines 120   # read Nova/Echo/... output without focusing
herdr agent send-keys nova esc         # send keys (esc, ctrl+c, enter, ...) to an agent's UI
herdr pane read w2:p2 --source visible # raw pane output for a non-agent command
```

Or just click the pane in the Herdr TUI and type — the agent runs there.

## How agents get work

1. The coordinator (Atlas role / main pane) dispatches with
   `herdr agent prompt <name> "..."` using the charter in `agents/<id>.md`.
2. Each agent only edits paths its charter owns (see `agents/agents.json`).
3. Shared state files (`agents/state.json`, `tools/dashboard/state.json`)
   are updated by the coordinator only, to avoid six agents writing one file.

## Dashboard shows live Herdr state

`tools/dashboard/server.py` exposes `GET /api/herdr`, which runs
`herdr agent list` and returns the named agents' real
`idle/working/blocked/done` status + pane ids. The dashboard polls it every
5 s: the header shows `Herdr live — 6/6 agents in panes`, each desk shows a
`herdr <status> · <pane>` chip, and the detail panel has a *Herdr terminal*
row. This is separate from the dashboard's simulated task progress — when
Herdr is unreachable the dashboard says `Herdr offline — simulation only`
and keeps working. Start the dashboard server from inside Herdr so the
`herdr` CLI can reach the session.
