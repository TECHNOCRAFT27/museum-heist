# STATUS — Sprint note (Atlas reconciliation)

Updated: 2026-12-16T09:50:51Z by atlas (Lead Developer / Coordinator).
Sources: owner paths from `agents/agents.json`; task/status from
`agents/state.json` (reconciled this round). Statuses use the shared
vocabulary in `agents/README.md`: `ready`, `working`, `blocked`,
`reviewing`, `done`, `idle`.

## Current sprint

| Agent | Task | Owner paths | Status |
| --- | --- | --- | --- |
| atlas | Reconciliation: reconcile shared state and write docs/STATUS.md sprint note | docs/**, project.config.json, agents/agents.json, agents/state.json, agents/*.md | done |
| nova | Camera hardening for the dynamic co-op camera | scripts/gameplay/**, scenes/actors/**, scripts/camera/**, scenes/camera/** | working |
| pixel | Museum layout in scenes/levels (museum level route, spawns, target zone) | scenes/levels/** | working |
| prism | Sprites from design board (docs/gameidea.svg / docs/GAME_DESIGN.md) | scenes/props/**, assets/sprites/**, assets/shaders/**, assets/models/** | working |
| echo | UI label overhaul for scenes/ui and scripts/ui | scenes/ui/**, scripts/ui/** | working |
| sentinel | QA report: verify menu -> museum level and carry-to-target flow | tests/**, build/** | working |
| hr | Performance review + hiring authority | agents/calendar.json, agents/performance.json, agents/hr.md | working |

## Open loops

- Dashboard sync: `tools/dashboard/state.json` was not edited in this
  reconciliation (owned by dashboard/loop; explicit task constraint).
  The coordinator/loop must sync it from `agents/state.json` so the
  dashboard reflects this round, per MEMORY standing directive 1.
- Cross-agent acceptance pending: nova's camera hardening against
  pixel's museum layout sightlines/routes; echo's UI labels against
  nova's signals; prism's sprites against the design board; sentinel's
  QA report to confirm menu -> museum level -> carry glass frame to
  target -> completion end to end.
- HR outcomes pending: performance review results belong only in
  `agents/performance.json` (HR-owned, not edited here); any new hires
  HR recruits must be added via `agents/agents.json` with clear owned
  paths before work starts.
- Real art/audio still pending (per `docs/MEMORY.md` snapshot); prism's
  design-board sprites are the next art step.
- Commit/push pending coordinator: agents were instructed not to git
  commit this round, so integrating and pushing these parallel changes
  is the coordinator's loop step.
- Each working agent must report changed files and update its own
  handoff to atlas before its status moves to `done`/`reviewing`.

## Risks

- State drift: `agents/state.json` is the human/agent-edited mirror and
  the dashboard keeps its own `tools/dashboard/state.json`; if the loop
  sync lapses, the two disagree and the dashboard lies about the sprint.
- Ownership collisions: parallel work is only safe if every agent stays
  inside its owner paths above — in particular nobody but atlas writes
  `agents/state.json`, nobody but HR writes `agents/performance.json` /
  `agents/calendar.json`, and nobody hand-edits `build/**` or
  `tools/dashboard/state.json`.
- Camera/museum coupling: hardening the dynamic co-op camera can change
  framing, split behaviour, and route readability in the museum layout;
  sentinel's QA report is the gate before calling either done.
- Design-board fidelity: prism's sprites depend on the transcription in
  `docs/GAME_DESIGN.md` matching the canonical `docs/gameidea.svg`.
- Snapshot progress: `progress` values in `agents/state.json` are the
  coordinator's dispatch snapshot for this round, not verified
  completions — do not read them as acceptance.
