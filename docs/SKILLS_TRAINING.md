# Skills training map

Where each agent's role skills live and what to load before working.
Global skills: `~/.agents/skills/<name>/SKILL.md`. Codex skills:
`~/.codex/skills/.system/<name>/` and its plugin cache
`~/.codex/.tmp/plugins/plugins/<plugin>/skills/`. Project skills live in
`docs/skills/` and `addons/godot_mcp_toolkit/CompanionSkills/`.

Rule: read the SKILL.md of your assigned skills first, then do the task
applying them. Don't copy skill files into the repo (licensing) - reference
them by path. Never skip verification because a skill says so.

| Agent | Load these skills | Why |
| --- | --- | --- |
| atlas | chief-of-staff, to-spec, handoff | coordination, specs, clean handoffs |
| nova | godot-mcp-toolkit (project), debugging-and-error-recovery, tdd | engine work + bug hunting |
| pixel | omarchy-make-game, game-studio (Codex plugin) | level/game design |
| prism | frontend-design, canvas-design, figma | visual art direction |
| echo | frontend-design, accessibility-engineering | UI polish + a11y |
| sentinel | tdd, code-review, debugging-and-error-recovery | QA evidence |
| hr | chief-of-staff, ponytail | people ops, minimal process |
| patch | debugging-and-error-recovery, ponytail | fixer, smallest change |
| scout | code-review, doubt-driven-development | adversarial review |
| lace | frontend-ui-engineering, performance-optimization | dashboard function |
| mona | frontend-design, theme-factory | dashboard identity |
| codex | game-studio, build-web-apps, build-web-data-visualization, review-agent | its installed plugins |

Training prompt for an agent (send when it is idle):

> Read docs/SKILLS_TRAINING.md, then load the SKILL.md files for your row
> (if a path is unavailable, say so and continue). Apply them to your
> current task: <task>. Reply with which skills you used and how they
> changed your approach.
