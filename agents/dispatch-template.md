# Dispatch Template

Copy everything below the line, fill it in, and give it to the agent (in OpenCode: spawn a subagent using `agents/<agent-id>.md` as its role prompt, prefixed with this dispatch — or ask Atlas to dispatch it).

---

## Task

<One or two sentences: what to build/fix/verify, and why.>

- **Title:**
- **Agent:** <atlas | nova | pixel | prism | echo | sentinel> (must own the paths below — see `agents/agents.json`)

## Context files

List the exact files/scenes/scripts to read first, and the paths this agent owns for this task:

- Read first:
  - `<path>`
  - `<path>`
- Paths you may edit (owned by this agent):
  - `<glob, e.g. scripts/gameplay/**>`
- Do NOT edit: everything else, especially `build/**` (generated, never hand-edit), `project.godot`, and other agents' paths. Need something outside your paths? Stop and report the exact need to Atlas.

## Acceptance criteria

Numbered, checkable outcomes — "done" means every box is true:

- [ ] <criterion 1, e.g. "Menu → museum level loads with no errors">
- [ ] <criterion 2>
- [ ] <criterion 3>
- [ ] Own entry in `agents/state.json` updated (`status`/`currentTask`/`progress`/`updatedAt`) and an `activity[]` entry appended; changed files listed in the reply to Atlas.

## Deadline / notes

- **Deadline:** <date/time or "no deadline — next handoff">
- **Depends on:** <agent/task that must land first, or "none">
- **Notes:** <constraints, references, screenshots, "coordinate with <agent> on <signal/name>">
