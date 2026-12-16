# Dashboard visualization notes

What the Virtual Office dashboard shows, why, and from which sources.

## Principles applied (dashboard / dataviz research)

- **Answer "what is happening now" at a glance** (Stephen Few): a KPI row
  up top, small multiples below, no decoration without data.
- **One question per widget**: office = who is doing what; pulse =
  activity trend; brain = how agents relate to shared tools; XP = who is
  performing; timeline = who is on shift; notes = human annotations.
- **Show change, not just state**: a waveform reads better for "pulse"
  than a table; XP bars compare agents in one glance.
- **Meaningful motion only**: pulses fire on state changes and along
  active edges; everything freezes under
  `prefers-reduced-motion: reduce`.
- **Small node counts** in the network view (7 agents + 4 tools) so it
  stays legible; no force simulation needed.
- **Layout is the user's**: every widget is draggable (and collapsible),
  order and collapse state persist in `localStorage`, keyboard users can
  reorder with the focused handle's arrow keys, and a Reset layout
  button restores the default.

## Widgets

| Widget | Visual | Data source |
| --- | --- | --- |
| Office floor | desks + monitors | `state.json` / `/api/state` |
| Team pulse | animated waveform per agent | Herdr live state + simulation |
| Agent brain | radial network with flowing particles, clickable nodes | roster + Herdr + XP |
| XP leaderboard | horizontal bars with level | `/api/performance` |
| Shift timeline | 24h gantt with "now" marker | `/api/calendar` |
| HR panel | leaderboard + rewards feed | `/api/performance`, `/api/calendar`, `/api/freelancers` |
| Task board | 3 columns | `/api/state` |
| Activity log | event feed | `/api/state` |
| Brain notes | free-text notes, autosaved | `localStorage` |

## Implementation

- `viz.js` draws the canvases with the plain Canvas 2D API (no CDN, works
  offline); `app.js` owns the draggable layout and feeds the widgets on
  the same 3-second refresh cycle.
- Colours come from each agent's roster colour so the office, waveform,
  brain and XP bars stay visually consistent.
