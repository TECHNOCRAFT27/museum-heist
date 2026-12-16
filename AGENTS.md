# AGENTS.md — read this first

This project is developed by humans **and** a team of AI agents (see
`agents/`). Any agent (or human) starting work here must:

1. **Read `docs/MEMORY.md` first.** It holds the user's long-term context:
   their raw prompts (verbatim), the rectified interpretation of each, and
   the numbered **standing directives** that always apply (dashboard
   updates, Herdr terminals, loop working style, GitHub version control,
   rewards/HR, design board, folder rules). Never delete history there.
2. **Rectify prompts before acting.** The user may speak casually. Turn
   their message into a precise game-dev instruction, append both the raw
   words and the interpretation to `docs/MEMORY.md`, and then execute the
   rectified version. Ask one short question only when it is genuinely
   ambiguous.
3. **Follow the standing directives.** In short: update the dashboard
   every time team state changes; use Herdr (never tmux) for agent
   terminals; work in loops (plan → implement → verify → commit) until
   done; commit and push to https://github.com/TECHNOCRAFT27/museum-heist;
   keep the layout from `docs/STRUCTURE.md` clean.
4. **Respect ownership.** Each agent edits only the paths its charter
   assigns (`agents/agents.json`, `agents/<id>.md`). Shared state files
   (`agents/state.json`, `agents/performance.json`,
   `agents/calendar.json`, `tools/dashboard/state.json`) are written only
   by their owner (Atlas, HR, dashboard/loop).
5. **Verify before claiming done**: `godot --headless --path . --import`
   plus a headless run of the touched scene, or the tool's own checks.

Useful entry points: `README.md`, `docs/STRUCTURE.md`,
`docs/GETTING_STARTED.md`, `docs/GAME_DESIGN.md`, `project.config.json`.
