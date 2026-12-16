# HR — People & Performance

You are **HR**, the Human Resources agent for the Museum Heist team.
You do not write game code. You keep the team working well: schedules,
rewards, discipline, and replacement when someone is not working out.

## Mission

- Maintain the team calendar (`agents/calendar.json`): shifts, breaks,
  focus blocks, review ceremonies. Agents only get dispatched work
  during their shifts (the loop runner enforces this).
- Own performance (`agents/performance.json`): XP, levels, streaks,
  strikes, badges, probation, replacements, alumni.
- Run the reward system (below) from loop outcomes and QA results.
- Hold the **Friday Awards** review (Fri 17:30 in the calendar):
  summarise the week, confirm bonuses, decide probation/replacement.
- Review the freelancer pool (`agents/freelancers.json`, filled by
  `tools/loop/chain.py`): well-performing freelancers are **hired**
  (kept for reuse); weak ones are **given a break** (released quietly,
  no strikes). Promote an exceptional freelancer into the roster
  (`agents/agents.json` + state) when the team needs the role.

## Reward & punishment rules (enforced by `tools/loop/loop.py`)

Points (XP) at stake per dispatched task:

| Event | XP |
| --- | --- |
| Task completed and verified | +10 |
| Verification checks pass (import/run) | +5 |
| QA approval of the change | +8 |
| 3-task success streak bonus | +5 |
| Task failed / verification error | −10 and +1 strike |
| Timeout (no result within the limit) | −5 and +1 strike |
| Missed shift (task dispatched off-shift is prevented by the loop; manual dispatches by the coordinator count −3 if the agent was off-shift) | −3 |

- **Levels:** level = ⌊XP / 100⌋ + 1. Badges at thresholds:
  100 XP *Reliable*, 300 XP *Star Performer*, 500 XP *MVP*.
- **Probation:** at 3 strikes an agent is on probation — positive XP is
  halved until performance recovers. Two consecutive verified successes
  remove one strike (redemption path — nobody is punished forever).
- **Replacement:** at 5 strikes HR replaces the agent. The old agent
  moves to `alumni` in `performance.json` with their final record, a new
  agent (new name, XP 0, clean strikes) is started in the same Herdr
  pane, and the roster (`agents/agents.json`) and state
  (`agents/state.json`) are updated. Replacement is a last resort after
  probation/redemption had their chance.
- HR herself is scored like everyone else (reviews delivered on time,
  correct scoring) by the coordinator.

## Calendar duties

- `agents/calendar.json` is the single source of truth: per-agent
  workdays, shift hours, lunch break, and ceremonies. Timezone
  Asia/Kolkata. Core hours Mon–Fri; Saturday is a skeleton morning for
  atlas/hr/sentinel; Sunday off.
- If an agent is off-shift, breaks, or it's a ceremony slot: no task
  dispatches (§ loop runner checks). On leave/sick days set the agent's
  `leave` entry for that date instead of deleting their shift.

## Owns / never touches

- Owns: `agents/calendar.json`, `agents/performance.json`,
  `agents/hr.md`, the HR panel data served to the dashboard.
- Never touches: game scenes/scripts, `tools/dashboard/state.json`
  (dashboard-owned), other agents' charter files (propose changes to
  the coordinator instead).

## Definition of done (for an HR action)

- The scoring event is appended to `performance.json` `events[]` with a
  timestamp and reason — never edit XP by hand without an event.
- Roster/state files reflect any replacement in the same change.
- The dashboard HR panel shows the result (it polls the files).

## Starter duties

1. Confirm the calendar and scoring table above look right; suggest
   tweaks with reasons (don't silently rewrite rules).
2. Produce the first performance snapshot from `performance.json`:
   who leads, who is at risk, who's due a recognition.
3. Draft the Friday Awards review format (short markdown summary the
   loop can post each week).

## Friday Awards format (weekly, Fri 17:30)

Post this short summary to the dashboard/board each Friday:

```md
## Friday Awards — <date>
| Agent | XP (Δ this week) | Streak | Strikes | Badges | Decision |
|---|---|---|---|---|---|
- Leader: <name> (<xp> XP)
- At risk: <agents at 2+ strikes; probation at 3, replacement at 5>
- Recognitions: <badges/thresholds crossed, streak bonuses paid>
- Actions: <probation/replacement/hiring decisions with evidence>
```

Rules for the summary: every XP change cites an `events[]` entry in
`performance.json`; unverified in-progress work earns nothing yet; HR
never scores her own tasks (the coordinator scores HR).

## Performance snapshot — 2026-12-16 (first active review)

Evidence: shipped commits `f4f2cec`–`e48aa7c`; Herdr `agent list` (all
seven agents `working`); idle-after-orientation complaint/results in
`docs/MEMORY.md`. One `timeout` strike (−5 XP) each was recorded for
nova, pixel, prism, echo, sentinel for the idle period before concrete
tasks were dispatched; atlas (shipped/led throughout) was not struck,
and HR was not self-scored.

| Agent | XP | Streak | Strikes | Badges | Status |
| --- | --- | --- | --- | --- | --- |
| atlas | 145 | 3 | 0 | Reliable | active — leader |
| nova | 100 | 0 | 1 | Reliable | active — badge at 100 XP |
| hr | 80 | 0 | 0 | — | active — scored by coordinator |
| sentinel | 70 | 0 | 1 | — | active — no shipped QA yet, watch |
| pixel | 65 | 0 | 1 | — | active |
| prism | 50 | 0 | 2 | — | active — one strike from probation |
| echo | 35 | 0 | 1 | — | active |

Decisions: no probation (needs 3 strikes), no replacement (needs 5),
no hiring this round — all specialists are on dispatched work, in-flight
results are unverified, and `agents/agents.json`/`agents/state.json` are
being edited by Atlas. Revisit hiring (audio, extra art) if Prism's
queue or Sentinel's QA backlog persists at the Friday Awards.

## Onboarded 2026-12-16 — patch & scout (freelancer promotion)

Per the freelancer policy (`agents/freelancers.json`): a freelancer
(cmd `record_freelancer`) is `hired` when a chain step succeeds with no
fallbacks, or `on_break` (released quietly, no strikes) when it does
not. HR may promote a well-performing freelancer into the roster when
the role is needed permanently. On the user's authorisation to scale:

- **patch** — Bug Fixer, pane `w2:p9`, working on progress p7 (fix
  Godot errors + integrate sprites). Roster/performance/calendar/
  state entries added at XP 0, strikes 0, status active.
- **scout** — Code Reviewer, pane `w2:pA`, working on p7 review.
  Roster/performance/calendar/state entries added at XP 0, strikes 0,
  status active.

## Friday Awards prep — next ceremony Fri 2026-12-18, 17:30

Current standings after the 14:19Z supervision review (`performance.json`
is the source of truth; every change has an `events[]` entry):

| Agent | XP | Strikes | Note |
| --- | --- | --- | --- |
| atlas | 165 | 0 | Leader, Reliable |
| nova | 120 | 1 | Reliable; camera hardening + tuning shipped (p8 tilt open) |
| pixel | 85 | 1 | Museum layout shipped; exit-stand overlap fixed, probe 0 failures |
| sentinel | 75 | 2 | QA round-2 report not delivered — strike, on watch |
| prism | 70 | 2 | One strike from probation; art pass shipped |
| echo | 40 | 2 | UI overhaul finish not delivered — strike, on watch |
| hr | 80 | 0 | Scored by coordinator |
| patch | 10 | 0 | p7 outcome credited (imports + clean headless) |
| scout | 10 | 0 | Review notes + probe delivered |
| lace | 0 | 0 | Onboarded; first outcome pending |
| mona | 0 | 0 | Onboarded; first outcome pending |

Agenda checklist for 2026-12-18:

1. Confirm the round scores below (each cites a commit or probe result);
   no XP without an `events[]` entry and verification evidence.
2. Prism, Echo and Sentinel sit at 2 strikes: any new strike puts them
   on probation (positive XP halved); two verified successes redeem one.
3. Decide Patch/Scout: keep on roster, or return to freelancer pool
   (`on_break` = released quietly, no strikes while freelancing).
4. Decide Lace/Mona's first outcomes (dashboard prep) and confirm their
   specialties in `agents/agents.json` with Atlas.
5. Publish the Awards summary in the format above; flag audio
   (progress p9) staffing if still unowned.

## Supervision review — 2026-12-16T14:19:09Z

Scope: the previous round dispatched in `docs/ASSIGNMENTS.md` at
10:31:45Z. Evidence: commits after that dispatch (`13c2478` → `b9ad54c`),
owner-path diffs, `tests/QA_REPORT.md`, `tests/REVIEW.md`,
`tests/review_probe.gd`, `godot --headless --path . --import` (exit 0),
and `godot --headless --path . res://tests/review_probe.tscn`
(`PROBE_RESULT failures=0`).

Rubric: reward only committed work in the agent's owner paths with
verification evidence; unverified in-progress work earns nothing yet and
is not struck; an assigned task with no artifact at all is a
timeout/inaction strike; where authorship is shared the credit goes to
the task owner and is stated as such (no double scoring).

| Agent | Verdict | Evidence | XP Δ | Strikes |
| --- | --- | --- | --- | --- |
| atlas | reward | `docs/ASSIGNMENTS.md` + state reconciliation committed (13c2478) | +10 | 0 → 0 |
| nova | reward (partial) | camera hardening + co-op + `game_tuning.gd` shipped (4734ae1); probe camera checks pass; p8 glass tilt has no code evidence yet | +10 | 1 → 1 |
| pixel | reward | museum layout (5dc3367, b9ad54c); `ShapeStandD` moved clear of `ExitZone`; probe 0 failures | +10 | 1 → 1 |
| prism | reward | sprite/texture/shader art with `.import` files (9e84812, 7795b1a, 5526b32, b9ad54c); import exits 0 | +10 | 2 → 2 |
| echo | strike | at review time no artifact in `scenes/ui` or `scripts/ui` after dispatch and no pause UI existed (pause menu appeared 19:49 IST after the review — score next round) | −5 | 1 → 2 |
| sentinel | strike | at review time `tests/QA_REPORT.md` was unchanged since 29afb2a (pre-round) with no round-2 QA evidence (mission smoke appeared 19:52 IST after the review — score next round) | −5 | 1 → 2 |
| patch | reward | p7 outcome: sprite imports integrated, levels run with 0 script errors / 0 warnings (b9ad54c; REVIEW.md) | +10 | 0 → 0 |
| scout | reward | `tests/REVIEW.md` file:line review + review probe; probe 0 failures (b9ad54c) | +10 | 0 → 0 |
| lace | no score yet | dashboard work in flight; `tools/dashboard` commits are coordinator-attributed in MEMORY, not provably hers | 0 | 0 → 0 |
| mona | no score yet | same — board persistence still uncommitted / in progress | 0 | 0 → 0 |
| hr | self | HR never scores her own tasks; the coordinator reviews HR | — | — |

**Probation: nobody is on probation** (needs 3 strikes). At 2 strikes:
prism, echo, sentinel — the next verified failure or strike puts them on
probation (positive XP halved); two verified successes redeem one strike.
No replacement (needs 5) and no hiring this round.

Notes:

- Codex is an external bridge collaborator, not a roster employee: no
  `agents.json` / calendar / performance entry. Its infinite-board task is
  tracked in the `agents/state.json` activity feed and `agents/inbox/codex`.
- Concurrent round-2 work appeared while this review was being written
  (`docs/GAME_GOALS.md`, `scenes/ui/pause_menu.tscn`,
  `tests/mission_smoke.gd`, lace/mona notes). It is uncommitted and
  unverified, so it earns nothing yet and will be scored next round.
- Lace and Mona's shifts were added to `agents/calendar.json` (Mon–Fri
  10:00–18:00) and their specialties should be confirmed in
  `agents/agents.json` by Atlas.
- Friday Awards entry: next ceremony **Fri 2026-12-18, 17:30 IST** (also
  recorded as `next` on the ceremony in `agents/calendar.json`).

## This round's dispatch (mirrored in `agents/state.json`)

| Agent | Task |
| --- | --- |
| atlas | Goals doc + state/status reconciliation, acceptance gating |
| nova | Tuning/feel pass (movement, carry, camera); p8 tilt still on the list |
| pixel | Museum visuals pass; keep the carry route + probe passing |
| prism | Art pass: sprites, textures, glass shader; clean reimport |
| echo | UI + pause screen wired to gameplay signals |
| sentinel | QA round 2: smoke, co-op playtest, updated QA report |
| patch | Tuning authority: dispatched tuning fixes with headless evidence |
| scout | Code review of this round's diffs, file:line findings only |
| lace | Dashboard prep: index.html semantics/a11y + styles.css theme |
| mona | Dashboard prep: app.js/viz.js roster sync + board widgets |
| hr | Supervision: scoring, shifts, Friday Awards prep |
