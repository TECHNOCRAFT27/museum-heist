---
name: intent-compiler
description: Convert the user's informal English, Hindi, or Hinglish game-development ideas into precise, reviewable Museum Heist tasks while preserving intent and surfacing uncertainty.
---

# Intent compiler

Use this workflow whenever the user gives a broad, casual, mixed-language, or
partly unclear request for this project.

## Language

- The user understands English and Hindi. Accept either language and natural
  Hindi-English code-switching (Hinglish).
- Keep explanations in simple English by default. If the user writes in Hindi
  or Hinglish, reply in simple Hindi/Hinglish unless they ask for English.
- Keep common software terms such as scene, script, dashboard, model, and
  build in English; explain unfamiliar terms in one short phrase.

## Compile the request

1. Read `AGENTS.md`, `docs/MEMORY.md`, and the relevant design/ownership files.
2. Preserve the user's raw goal. Never insult, judge, or call the user's idea
   stupid; translate it respectfully.
3. Separate explicit requirements from optional ideas and assumptions.
4. Produce a short task brief with: Goal, player-facing result, implementation
   instructions, likely files/systems, acceptance checks, and open questions.
5. Use concrete verbs and measurable checks. Say "inspect first" when the
   correct file or behavior is not known.
6. Ask one short question only if a missing decision blocks safe implementation.
7. Append the raw request and its rectified interpretation to `docs/MEMORY.md`
   before implementation. Never rewrite prior entries.
8. Keep actions reviewable: edit only authorized project paths, verify, log,
   and summarize the exact outcome. Never claim simulated agent activity is a
   real Herdr dispatch.

## Output shape

```text
Goal:
Player-facing result:
Implementation instructions:
Likely files/systems:
Acceptance checks:
Open questions:
```

Use plain, short sentences. The dashboard's "Idea → clear task" control calls
the same workflow through a user-triggered server-side OpenAI Responses API
request. Never ask the user to paste an API key into the dashboard.
