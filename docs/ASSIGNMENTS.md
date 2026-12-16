# ASSIGNMENTS — supervisor dispatch (Atlas)

Updated: 2026-12-16T10:31:45Z. Sources: `docs/MEMORY.md`,
`docs/STATUS.md`, `agents/agents.json`, `tools/dashboard/*`.
Rule: work only inside your owner paths; anything else goes back to
Atlas. No git commit this round (coordinator commits). Atlas edits no
game code and nothing under `tools/dashboard/`.

| Agent | Next task | Owner paths |
| --- | --- | --- |
| atlas | Supervisor: review all handoffs, reconcile agents/state.json and docs/STATUS.md, gate done vs acceptance criteria | docs/**, project.config.json, agents/agents.json, agents/state.json, agents/*.md |
| nova | Glass tilt mechanic + proximity warnings (p8) with HUD warning signals; verify dynamic camera still holds in museum route | scripts/gameplay/**, scenes/actors/**, scripts/camera/**, scenes/camera/** |
| pixel | Museum layout pass: entrance-gallery-target route, Bob/Joe/frame spawns, target zone sized for carried frame, collision/sightline check | scenes/levels/** |
| prism | Design-board sprites: finalize Bob/Joe/glass-frame sprites and transparent glass shader, import cleanly | scenes/props/**, assets/sprites/**, assets/shaders/**, assets/models/** |
| echo | Game UI label overhaul finish: HUD/menu/pause/complete labels on UiTheme tokens, readable at play distance | scenes/ui/**, scripts/ui/** |
| sentinel | QA report: headless smoke (menu to museum), co-op carry-to-target playtest, defects filed with repro steps | tests/**, build/** (read-only) |
| hr | Performance review of this round's handoffs + lace/mona onboarding pack (roster/calendar/performance proposals to Atlas) | agents/calendar.json, agents/performance.json, agents/hr.md |
| patch | Fix Godot errors and integrate new sprites (p7): smallest diffs on Atlas-named files only, headless import/run evidence | scripts/** (Atlas-named files only), scenes/** (Atlas-named files only) |
| scout | Code review of patch p7 diffs and sprite integration: file:line findings to Atlas and owner, no direct fixes | tests/** (review notes only) |
| lace | Dashboard UI polish: index.html widget semantics/a11y and styles.css theme, responsive layout, contrast and focus states | tools/dashboard/index.html, tools/dashboard/styles.css |
| mona | Dashboard behaviour/widgets: app.js seed roster sync to 11 agents, viz.js AGENT_ORDER + pulse/brain/XP/timeline widgets for 11 | tools/dashboard/app.js, tools/dashboard/viz.js |

## Overlap carve-outs (supervisor-gated)

- patch may touch `scripts/**`/`scenes/**` only on files Atlas names in
  the dispatch, smallest diff, owner reviews — otherwise no overlap.
- scout's `tests/**` is review notes only; sentinel owns the QA tests.
- `agents/hr.md` is HR's carve-out inside Atlas's `agents/*.md`.
- lace/mona split the dashboard by file, no shared files;
  `tools/dashboard/server.py` and `state.json` stay loop-owned (no hand
  edits this round). HR + Atlas register lace/mona in
  `agents/agents.json` / calendar / performance before their first edit.

## Sequence

patch (p7 fixes) -> scout review -> sentinel QA gate. nova/pixel/
prism/echo proceed in parallel inside their own paths; lace/mona work
in parallel on the dashboard with no game dependencies; hr reviews
only scout/sentinel-backed handoffs.
