# MEMORY — the user's long-term context

**How this file works.** This is the durable memory for the Museum Heist
project. Every agent reads it at the start of a session and updates it,
never deletes history:

1. The user's raw words are kept **verbatim** under *Raw prompt log*
   (typos included — they are the user's actual thinking).
2. Each raw prompt is followed by a **rectified interpretation** (what
   it means as clear game-dev instructions) and what was done about it.
3. Confirmed decisions become **standing directives** (numbered, with
   a date) so they never have to be repeated again.

Root `AGENTS.md` instructs every agent to read this file first. Do not
"forget my context" by dropping entries: append, amend, never wipe.

---

## Standing directives (apply always)

1. **(2026-12-16) Update the dashboard every time.** Any change to team
   state (agents, tasks, rewards, shifts) must be reflected in the
   Virtual Office dashboard (`tools/dashboard/`) or its state files
   before the change is considered done. The dashboard must stay
   dynamic: it re-fetches every 3 seconds with a visible countdown.
2. **(2026-12-16) Herdr is the multiplexer; tmux is not used.** Agent
   terminals live in the Herdr workspace `game-agents`
   (`tools/herdr/`).
3. **(2026-12-16) Work in loops, don't stop early.** For open-ended work
   (UI polish, rewards, HR) run plan → implement → verify → commit and
   keep iterating until the goal is met or a real blocker needs the
   user.
4. **(2026-12-16) Rectify my prompt, then act.** The user may speak
   casually; interpret it as a game developer would, restate the clear
   instruction, and only ask when the meaning is genuinely ambiguous.
5. **(2026-12-16) Version control is GitHub, always pushed.**
   `origin` = https://github.com/TECHNOCRAFT27/museum-heist. Commit
   small changes with clear messages and push; keep README/CHANGELOG
   current.
6. **(2026-12-16) Keep the folder structure clean** (`docs/STRUCTURE.md`)
   and commit generated output never (`.godot/`, `build/`).
7. **(2026-12-16) The design board is `docs/gameidea.svg`** (canonical
   copy) transcribed in `docs/GAME_DESIGN.md`.
8. **(2026-12-16) The team uses rewards and punishment.** Agents who do
   good work earn XP/rewards, bad work earns strikes and possibly
   replacement by a new agent; HR (`agents/hr.md`) enforces it from
   `agents/performance.json`. Employees work on a calendar
   (`agents/calendar.json`).
9. **(2026-12-16) OpenAI/Codex project handoff.** Read this memory and
   `AGENTS.md` before acting. Treat the user's current request as the task;
   inspect the actual project, implement it in the project, and verify it.
   Do not substitute a prompt, plan, or TXT handoff for implementation unless
   the user asks for one.
10. **(2026-12-16) Verify the interaction the user asked for.** For dashboard
    work, reload the current UI and exercise the relevant pointer/keyboard
    interactions at the user's current browser size. For game work, import and
    run each touched scene. Syntax checks alone do not prove a visual feature
    works. If a browser or network restriction blocks verification, say exactly
    what was and was not verified.
11. **(2026-12-16) Keep claims matched to evidence.** Distinguish implemented,
    syntax-checked, imported, headlessly launched, and visually playtested.
    Never call work finished when required interactions or scenes remain
    unverified. Iterate after discovering a defect, then re-check it.
12. **(2026-12-16) Use the user's chosen AI workflow.** This project uses
    OpenCode as its coding agent. Do not add or require a separate OpenAI API
    key for dashboard prompt compilation; use the configured OpenCode CLI or
    integration and report any provider login requirement accurately.
13. **(2026-12-16) Protect concurrent work.** Check `git status` first. Stage
    only files owned by the task; leave pre-existing user/agent changes and
    shared state unstaged. Keep generated import/editor artifacts out unless
    the project explicitly tracks them.

---

## Raw prompt log (verbatim, newest first)

### 2026-12-16 · OpenAI project handoff and lessons

> "It was Do you have any special instruction for OpenAI as I am handing over my entire project to them? And if yes, update it into memory. And update your mistakes also that you think OpenAI should avoid it"

**Rectified interpretation:** record durable instructions for OpenAI/Codex taking over the project, including concrete mistakes from the recent collaboration and safeguards to avoid repeating them.

**Actions taken:** added handoff directives for implementation over placeholder plans, interaction-level verification, evidence-based completion claims, OpenCode-first AI integration, and preserving concurrent workspace edits.

**Mistakes to avoid (from this collaboration):** I previously gave an OpenCode TXT instead of implementing the requested dashboard feature; then described the Blueprint board as implemented although it was still incomplete and had not been browser-verified. I also left the OpenAI API-key path in place after the user asked to use OpenCode, and modified dashboard interaction code without reloading the `file://` browser preview. Future agents must finish the requested code, test the actual behavior, and clearly disclose real blockers before claiming completion.

### 2026-12-16 · Blueprint dashboard canvas interactions

> "मुझे एक request है. First of all, जो तुमने outline box और overview map जैसा बनाया है, वो map में मैं है ना, कहाँ पे भी अगर cursor move करा हूँ, वहाँ पे जो अपना normal dashboard है, वहाँ पे भी वैसे ही move होना चाहिए. And second, अगर मैं outline box में scroll करता हूँ, तो zoom in होना चाहिए वहाँ से. And second, जहाँ मेरा pointer है, mouse का, वहाँ से zoom होना चाहिए instead of right side of corner. मुझे mouse के side से चाहिए. और हाँ, तुम drag and drop भी एक काम कर सकते हो कि right click से तुम है ना move कर सकते हो and left click से तुम place कर सकते हो. ऐसा कर दो, मतलब easy हो जाएगा तुम्हें. Second, तुम हर lens से तुम size बड़ा सकते हो. Second, तुमने blueprint वाला कुछ add ही नहीं किया and कुछ और भी तुमने चीज़ें नहीं बनाई. So I will really like कि अगर तुम कुछ नई चीज़ें नए से बनाते हो. listen it करना तुम भूल गए हो क्या? And try to make it in loop so you can create new things."

**Rectified interpretation:** build a Blueprint-inspired dashboard canvas with pointer-centered zoom, freely movable overview viewport and minimap zoom, right-button canvas panning, left-drag widget placement, snapping, resizable/selectable widgets, and saved node connections. Iterate through syntax and interaction verification before finishing.

**Actions taken:** implemented pan/zoom anchoring, minimap hover navigation and wheel zoom, right-drag panning, left-drag snapped widget placement, node selection/focus inspector, and saved connectable node wires. JavaScript syntax and diff whitespace checks pass; browser interaction verification remains to be run.

### 2026-12-16 · Resize every dashboard section from any direction

> "Mm There should be a way I can rescale from any direction. Basically all section I'm talking about in dashboard"

**Rectified interpretation:** add accessible resize grips on all four edges and all four corners of every dashboard widget, so the user can resize any section horizontally, vertically, or diagonally. Preserve the existing layout persistence, minimum sizes, and keyboard resizing behavior.

**Actions taken:** added eight keyboard accessible resize handles to every
dashboard widget. Edge and corner drags resize the corresponding dimensions;
west/north drags keep the opposite edge anchored. Sizes and offsets persist in
the saved layout. Starting a resize from Auto tile switches to Manual layout
so the chosen dimensions remain usable; double-clicking a handle clears that
widget's custom size.

### 2026-12-16 · Dashboard control plane, OpenAI, and bilingual intent compiler

> "You are the smartest of all model that I have. So can you improve and add more features in dashboard? Can you improve dashboard such a way that I can control each and single model and tweak the values? Secondly part, the dashboard is currently static. I cannot do much input regardless of anything. And it is just the front end. It does not have any backend also. So it does not communicate with OpenAI correctly. I want something that can connect, communicate with OpenAI simply. And second my perspective is the control panel. The control panel is just an output. I need something that I can fix and control each and every element on the game. Perhaps you can add more things. I have another request. First of all, mujhe Hindi mein samajh aata hai aur English samajh aata hai. So find skills jo Hindi mein language, English language mein zyada support kare. And the language that OpenAI is using currently is very hard to understand. So can you find skills? Okay, create a TXT file that can have a list of best skills from GitHub from internet or the internet which can be suitable for this project. And second, can you find MCP servers which can help in this project and improve our project? There might be a GitHub repository that we can use in this project. So recommend me the GitHub repositories that can help and boost up this project. Perhaps you can help me to polish my initial ideas on this game and my dashboard layout or dashboard system improvements idea or modify and improve project.config and other files for which it can improve the system. Currently idea is junk. But if you can filter out and improve my system in such a way that my models can, my OpenAI models can work very efficiently like you. Perhaps I have missed something and misinterpreted. So imagine you have a stupid kid saying yapping to you. And now you have to understand and make meaning out of it. So we need a compiler or a translator that can translate my stupid prompts into a proper code instruction like a software or pro game developer would. And second, I would really like you to work on Office Dynamics that I have created in the AI agent working together. I think they are not working properly. There might be more good way of communication. Can you help me to improve that? Perhaps if I missed something, you can ask me and please improve it. Bye"

**Rectified interpretation:** make the Virtual Office a real local control plane: add curated live game-tuning controls, a clear path to dispatch work and choose models, and a bilingual Hindi/English prompt compiler that turns informal ideas into reviewable engineering tasks. Connect user-triggered prompt compilation to OpenAI through a server-side API key (never the browser), research suitable project skills/MCP servers/GitHub repositories, write a plain-text recommendation list, and improve the agent coordination workflow without claiming that simulated activity is real work. Keep the interface simple, explain actions in plain English/Hindi, and document any feature that still needs user credentials or runtime setup.

**Actions taken:** added bounded live gameplay controls for player speed,
camera thresholds, and glass target/tolerance; Godot polls the local server
and the HUD safe band follows the same tolerance. Added explicit Herdr dispatch,
editable model priorities for freelancer chains, server-side OpenAI Responses
prompt compilation with English/Hindi/Hinglish modes, a project intent-compiler
workflow, and a researched `docs/TOOLS_RECOMMENDATIONS.txt`. Verified the
updated dashboard on port 8766, API validation and missing-key behavior, Python
and JavaScript syntax, and a headless museum run. OpenAI calls still need the
user's `OPENAI_API_KEY`. The old process on port 8765 served the new page but
not the new API, so restart `server.py` before using controls at the default
address.

### 2026-12-16 · Screenshot-based dashboard UI fix

> "ui is bad fix it"

**Rectified interpretation:** use the attached dashboard screenshot as the
visual bug report; make the long Task board stop dominating the page, improve
the section layout, and turn automatic tiling on by default.

**Actions taken:** enabled Auto tile when no preference is saved; added
measured compact grid packing and bounded, independently scrolling task
columns so the Task board cannot determine the height of the whole dashboard
row. Verified JavaScript syntax and the live dashboard rendering in the
browser; Auto tile was active and the task board remained contained.

### 2026-12-16 · Dashboard full screen and automatic tiling

> "Can you improve the dashboard? First of all are full screen option and second is section should it be good like hyperland similar to hyperland styling system where it can auto tie itself."

**Rectified interpretation:** add a dashboard full-screen toggle and a
Hyprland-inspired automatic widget tiling mode that lays sections out without
overlap while preserving the existing manual widget order and sizing option.

**Actions taken:** added accessible Full screen and Auto tile controls;
automatic tiling uses a responsive CSS grid, while switching back restores
saved manual sizes/order. Documented controls in the dashboard README.

### 2026-12-16 · Demand for visible 2.5D and dashboard overlap fix

> "I don't even feel the game is 2.5D and perhaps design about the dashboard. Dashboard has been improved but it is floating section one each other. Second, why you're not working on the game improvement? What kind of improvement you have did? Can you explain me to me? And first of all to show every single thing"

**Rectified interpretation:** acknowledge that the earlier asset/roster pass did
not deliver a visible 2.5D game or stop the dashboard cards from overlapping;
explain previous work plainly; make visible depth cues in the actual game,
prevent dashboard widgets from overflowing into neighboring sections, and log
the full scope and verification in project files.

**Actions taken:** added raised, beveled pillar faces to the museum scene and
constrained dashboard cards to their grid cells; continued with final checks.
Moved the fourth stand clear of the direct carry line after the active probe
reproduced a delivery failure; the full probe then passed with zero failures.
See project `CHANGELOG.md` and `docs/ART_DIRECTION.md` for the full record.

### 2026-12-16 · Art, gameplay, 2.5D, and dashboard polish

> "Currently I don't like any assets. Can you generate a new asset? Png Think about new art style and can you fix my game also as well as my dashboard code? Currently the UI look very bad. And game also look very bad. Try to polish it very goodly and fix the bugs. And if you fail that a mechanism can be improved, improve the mechanism. There are many chances that you can fix it, the camera angle. You can add new features if you want. And perhaps you can decide where to go more. And you have to log every single thing in files, right? And secondly, focus on the games. And if you have the power and possibility, can you convert entire game in 2.5D style game? I will really like that. And try to generate new assets because currently the assets looks very bad. Generate players, generate walls, generate level assets that can fit the level. And do some analysis and make the game playable"

**Rectified interpretation:** establish a cohesive new visual direction; create
PNG character and level art; improve game feel and fix verified bugs; polish
the dashboard; explore a practical 2.5D treatment; prioritize the playable
game loop; record decisions and progress in project files.

**Actions taken:** generated and imported painted PNG character and prop art;
integrated Bob/Joe sprites and added a collision-backed pedestal prop; began
dashboard roster migration from 7 to 11 agents; re-ran the review probe and
confirmed camera startup fixes while identifying one remaining museum exit
route collision issue. See `docs/ART_DIRECTION.md` for the staged 2.5D scope.

### 2026-12-16 · Museum asset creation

> "I want you to create assets for my games. Currently it is don't have any assets. So study the game and create asset and create asset in the folders as we have mentioned. You can take references from my references from documentation, a doc folder where I have an SVG game idea where I have created some assets. You can take reference on it, reference of it. And if you feel, feel free to create your own"

**Rectified interpretation:** inspect the Museum Heist design board, asset
folder rules, and existing sprites; create original game-ready art in the
documented asset folders, using the board as visual direction while preserving
existing player and glass art.

**Actions taken:** created a modular four-piece museum prop sprite set in
`assets/sprites/` and documented intended use and collision separation.

### 2026-12-16 · ChatGPT project takeover

> "So basically, I have created this project. I have already set up every single thing. You have to just check it. There, I was working using OpenCode and now I'm hand overing all my project to you. Please check every single thing that you studied and continue my work. There is every single thing that you need is present in the app. If you need some help, ask me"

**Rectified interpretation:** accept the Museum Heist project handoff from
OpenCode; read the project memory, handoff, ownership rules, and current
working state; verify the existing build; continue the active project work
inside its documented ownership rules; ask only when a game-design decision
cannot be resolved from the supplied project sources.

**Actions taken:** read the full handoff and sprint docs; confirmed GitHub
working tree baseline and active uncommitted review/dashboard edits; verified
Godot import and headless runs for museum, playground, and test. Found and
fixed two README discovery issues from `tests/QA_REPORT.md`. The remaining
glass-tilt rule is awaiting clarification because the canonical design board
does not specify tilt thresholds or failure behavior. The existing review
probe ran and reported six failures plus SubViewport stretch warnings; these
are handed to camera/gameplay owners for triage rather than silently changed
outside their ownership.

### 2026-12-16 · latest

> "perhaps you should update dashboard also and remember to update
> dashboard every time please note it down somewhereThe usual fix the
> problem of holding long-term memory. If you forget my context, it
> will be very bad for you. So, create something that can hold my
> prompt, my thinking for long-term. Second, I will translate it where
> I can speak something and you can understand, you know, you can
> comprehend and understand some sense that you can, like a game
> developer, speak.So, rectify my prompt efficiently and then use it as
> instructions."

**Rectified interpretation**

- *Problem:* agents lose context between sessions ("long-term memory").
  *Fix:* a durable memory file (`docs/MEMORY.md`) that stores the
  user's raw prompts and thinking permanently, loaded by every agent
  via root `AGENTS.md`.
- *Problem:* the user speaks casually; the intent can be unclear.
  *Fix:* every message is "rectified": I restate it as precise,
  game-developer-sense instructions, save both versions to memory, and
  then use the rectified version as the working instruction. If a
  reading is ambiguous I ask one short question instead of guessing.
- *Rule:* "update dashboard every time" → standing directive 1.

**Actions taken:** created `docs/MEMORY.md` (this file) and root
`AGENTS.md` with the read-first rule; dashboard updated for HR
(Desk 7) and its 3-second live refresh; the loop runner keeps the
dashboard state in sync after every task outcome.

### Earlier prompts (summarised, originals in git history / conversation)

- 2026-12-16 · *"format or structure my folder … create project.config
  file … dashboard connected with the control panel … more than 5
  agents … use azimuth/herdr/tmux terminals … every single thing
  parallel"* → folder restructure, `project.config.json`, 6-agent
  roster, Herdr workspaces, 3-second dashboard. (tmux later replaced by
  Herdr on the user's follow-up.)
- 2026-12-16 · *"we are used herdr use as tmux for multiple terminal"*
  → Herdr is the multiplexer (directive 2).
- 2026-12-16 · *"open a GitHub repository … maintain version control
  update readme files and every single thing … open the app of GitHub
  … open the app of Go[dot]"* → GitHub repo created + pushed, README/
  CHANGELOG, apps opened (directive 5).
- 2026-12-16 · *"I have add gameidea.svg inside doc folder"* → canonical
  design board in `docs/`, transcription in `docs/GAME_DESIGN.md`
  (directive 7).
- 2026-12-16 · *"chatgpt openside, can explain all concept to him"* →
  `docs/CHATGPT_BRIEFING.md`, pasted-ready briefing.
- 2026-12-16 · *"camera angle doesn't suit … split screen … dynamic …
  zoom a bit"* → dynamic collaboration camera (auto-merge, dynamic
  split axis, fit-both framing).
- 2026-12-16 · *"work in loop … UI of the label design is very bad …
  reward based system … punishment … replaced by a new agent … HR
  agent … employees working primarily like calendar"* → HR agent,
  `agents/calendar.json`, `agents/performance.json`, loop runner,
  UI label overhaul (Echo on the UI scenes, coordinator on world
  labels).

---

### 2026-12-16 · agents idle + HR must actively judge

> "And why my all agents are not doing something. Planner, give them some
> work and what the heck HR is doing. It works should be to seek whether
> everyone is working goodly or not and reward them, punish them
> accordingly."

**Rectified interpretation:** agents were only *oriented*, so they looked
idle. Dispatch concrete scoped tasks to every agent in parallel (Herdr
panes) and have HR actively review each agent's work right now, appending
rewards/punishments to `agents/performance.json` (and calendar updates if
needed) instead of waiting. Going forward the loop runner does this
automatically.

### 2026-12-16 · HR may scale the team

> "HR if you need some more agents higher rate increase agent as much as
> you want but just get work done."

**Rectified interpretation:** the user authorises HR to hire additional
agents (more Herdr panes) whenever the workload needs more hands. HR has
full authority to grow the team; the goal is completed work, not a fixed
headcount. Dispatch real work to every idle agent right away.

### 2026-12-16 · model routing + chain-reaction agents

> "If you fail your token has been exhausted by a model then try to replace
> my model by another model that is currently available to you.Can you pick
> a good model based on the level of intensity of the bug and the critical
> need of the model? If you feel that it doesn't require high level of uses,
> use low level of model. Remember, model must be used from slash model
> available once.Remember to before running any model or anything check its
> cookbook or you can say benchmark whether it is good or not.How about you
> create chain reaction like chain reaction like concept in agents? Whether
> you create chain of agents as much as you required but in end its work is
> over you derived it from the work. Like temporary freelancers."

**Rectified interpretation**
- *Model routing:* every dispatched step gets a model chosen by severity
  (trivial = light model, normal = standard, blocker/architecture = heavy),
  chosen only from models that are actually available, after checking the
  model's notes/benchmark in the registry. If a model fails or runs out of
  tokens, retry the step on the next model in the fallback order.
- *Chain reaction:* complex work is decomposed into a chain of temporary
  agent steps (researcher -> implementer -> verifier ...). Each link is a
  short-lived freelancer; the chain's final output is what survives, then
  the temporary agents are dissolved.
- Implemented as `agents/models.json` (registry + policy) and
  `tools/loop/chain.py` (chain runner); loop.py uses the same policy.

### 2026-12-16 · hire good freelancers, break bad ones, no local models

> "How about an idea? If realigns are goodly, you can hire them and if he
> doesn't work goodly, you can just give him a break. And remember, you
> don't need to run a local model. It will be cost, if not coefficient and
> probably crash my PC too. If it is possible, you can, but I will strongly
> avoid it."

**Rectified interpretation**
- *Freelancers (chain agents):* a temporary agent that performs well is
  **hired** (kept in the pool for reuse); one that underperforms is
  **given a break** (released quietly) - no strikes, no punishment.
- *Never route to local models* (ollama/qwen on this PC): excluded from
  routing regardless of tier; cloud models only.

### 2026-12-16 · godot errors on dashboard + hire fixers + show progress

> "Gives there are many errors I've seen in Go.Can you show all errors
> happening in Dashboard also and hire an agent for fixing it. An HR can
> you give more agents so the work can get fast and eventually tell me on
> Dashboard what progress you have made in the game. so I can play test it."

**Rectified interpretation:** (1) Godot runtime/import errors must be
visible on the dashboard (errors widget fed by a collector script), (2)
hire extra agents to fix them and speed the team up (HR may scale), (3)
the dashboard must show game progress so the user knows when it is worth
playtesting.

### 2026-12-16 · dashboard UI crew + supervisor + studio quality

> "Hey, I just want to notice that dashboard looking currently way as you
> need more UI designer specifically dedicated for dashboard improvements.
> So, higher mode UI developers and higher Vinsense of create more UI
> developers only dedicated for dashboard and read dashboard and fix the
> problems that everyone has. Supervisor, these assigned roles and assign
> walk to every single model, agents and fix it every single thing. And you
> can find scales from GitHub and scale.md related to your field and
> learnage.Work like Real Studio, Game Studio, you are. Take reference from
> Rockstar, Minecraft and other big studios and push past your limit."

**Rectified interpretation:** hire UI developers dedicated to the
dashboard; a supervisor (Atlas) assigns work to every agent; learn from
skill references (skill.md / GitHub skills); hold a big-studio quality bar
(Rockstar/Minecraft-level polish) and push past limits.

### 2026-12-16 · resizable dashboard widgets

> "Hey, can you just...I have a feature of resizing Windows sections in
> dashboard so I can resize Dragon Pro Move Windows anywhere I want
> freely. Smooth."

**Rectified interpretation:** every dashboard widget must be freely
resizable (drag the corner to any width/height), smoothly (rAF-throttled),
with the size remembered; drag-to-move and resize must work together.

### 2026-12-16 · switch an agent's model when tokens run out

> "There should be an ability to change model that currently using because
> agent has assigned a model and when model has exhausted token it becomes
> useless. It will not work. So, there should be option to replace model
> with the option currently available in open one goal."

**Rectified interpretation:** an agent whose model has exhausted its tokens
must be recoverable: provide a way to switch it to any model available in
OpenCode (/model), record the switch, and avoid routing to exhausted
models. Implemented as `tools/herdr/switch-model.sh`.

### 2026-12-16 · restart all agents, try a model change

> "Hey, I just want you to close all agents and restart all agents once
> again and while doing so, please try to change model and if you can't, I
> will do it myself."

**Rectified interpretation:** exit every agent pane and start them again;
while restarting, attempt to switch the model. The opencode CLI has no
--model flag and the TUI picker cannot be reliably driven with sent keys,
so the model change is left to the user via /models in the TUI (or the
"model" key in opencode.json).

### 2026-12-16 · two-way bridge to Codex, subagents for hard work

> "Where are your sub agents for it? If you want, I can install codecs as a
> CLI tool. It will be not hard. Just ask me once or else I will install it.
> Till then try to communicate to and fro. Don't ask me anything. It will be
> like a two way system. You will implement it."

**Rectified interpretation:** asked once: yes, install the Codex CLI. Until
then communicate both ways through a durable file mailbox, and use the
subagent tool for hard work. Implemented as `tools/bridge/bridge.py`
(auto-detects the Codex CLI/Herdr pane and switches from file mailbox to
live terminal messaging).

### 2026-12-16 · skill training for every agent

> "Open codecs, sorry codecs has downloaded skills for you for particular
> roles. Check entire project and download test skills and train agent with
> that skill. For which they can improve. If you want, you can hire more
> agents and tell open codecs to the same."

**Rectified interpretation:** inventory the skills Codex installed
(`~/.codex/skills`, plugin cache) plus the global OpenCode skills, map the
right ones to each agent's role, and train the agents by having them load
their SKILL.md before working. Tell Codex to do the same. Hiring more agents
is allowed if a skill needs a new owner. Implemented as
`docs/SKILLS_TRAINING.md`.

### 2026-12-16 · random levels, mobile, cutscenes, always-split camera, atmosphere

> "I really like if you add two three features first about I am thinking is
> random level generation but possible passes and second feature would be.
> Can you make it possible that it can run on mobile? ... May furry cut
> scenes. We can do that, right? Perhaps we need to work on a dual-split
> camera. Currently that is missing. The current logic of dual-split camera
> is if player is far distance away, it splits the screen. But I don't want
> such a mechanism. I want from starting a dual-split camera where a camera
> captures only one player's opposite side. Can you add visual elements,
> camera shine, camera effect, lighting and every single thing that can make
> a game vibrant? ... We can hire environment artists as an agent, at least
> two or three. communicate with open core he will do it"

**Rectified interpretation**
- Random level generation that is guaranteed solvable (validated by the solvability check).
- Mobile support (touch controls, stretch/viewport settings).
- Cutscenes / polish ("furry" = character-focused mini cutscenes; kept optional and toon-styled).
- Dual-split camera: ALWAYS split from the start, each half framing only its own player - remove the auto-merge mechanism.
- Atmosphere: lighting, camera shine/effects, particles, vibrancy; hire 2-3 environment artists.

### 2026-12-16 · gamified UI + game designer agent

> "Can you work on gamify UI? Currently the main menu sucks and game logic
> also sucks. We need a game designer agent also because the game mechanism
> level transition and every single thing is zero. We need to improve on it
> also."

**Rectified interpretation:** hire a game-designer agent; then improve the
gamified UI (main menu first) and the game mechanisms (level transitions,
progression, mission flow, scoring).

### 2026-12-16 · dashboard department + timestamped live section

> "Show me dashboard and show me exact current progress. Create an proper new
> section in dashboard. Or you can call it node. That visually shows what is
> happening. And update every single element with timestamp. Because I am
> saying dashboard is not updated every single time. Why it is no? I don't
> know. There should be a dashboard department. And why what the heck
> dashboard department is doing? Ask him to always every 3 seconds to update
> information. And what is progress on GitHub? Have you updated the core on
> GitHub? If yes?"

**Rectified interpretation:** the dashboard gets a new "Live now" node
showing current activity with a timestamp on every element, refreshing
every 3 seconds; Lace + Mona + Codex form the dashboard department
accountable for that; GitHub status is reported honestly.

### 2026-12-16 · swarm escalation: planner-to-planner link

> "Sure, go for it or tell the codecs to do it.Where is my nuclear reaction,
> the swarm of agent working for the project and ask open code and code X to
> create subagents to escalate work fast. Open code ask to agent code X that
> create a planner and communicate with our planner and work on the project."

**Rectified interpretation:** dashboard auto-progress from git commits is
approved; escalate the swarm (both coordinator and Codex spawn subagents);
Codex must create a planner subagent that coordinates with our planner
(Design) through a shared plan file and keep working the project.

### 2026-12-16 · dashboard shows both agent families identically

> "GitHub, sorry, in dashboard, both agents of codecs and open code should
> be visible and shown by identical things, uniqueness and tell me what they
> are doing."

**Rectified interpretation:** the dashboard lists OpenCode and Codex agents
together, in one visual language: unique badges (kind, name/pane), status and
current activity. Sent to Codex as a dashboard-department task.

### 2026-12-16 · every widget must refresh with a real timestamp

> "brand note, activity locks, gold dot error, game process, game controller,
> shift timeline, HR people and performance, XP level leaderboard, office
> floor, team plus, passes and agent brain is not being updated frequently
> and time stand is not missing or it is fixed."

**Rectified interpretation:** all widgets (brain notes, activity log, Godot
errors, game progress, controls, shift timeline, HR panel, XP leaderboard,
office floor, team pulse, agent brain) refresh on one 3s scheduler with a
per-widget updated timestamp and stale indicator. Sent to Codex.

### 2026-12-16 · is there a dashboard database? 5-second update API + audit

> "Hey, is there in database for dashboard and can we create an API request
> to agent about requesting updates on it every 5 seconds? Write and program
> audit."

**Rectified interpretation:** answer honestly (no database: JSON files +
localStorage), provide a 5-second update cadence, and program an audit.
Implemented: tools/dashboard/audit.py (checks each JSON source exists/parses/
is fresh, roster<->performance<->state consistency and the API route contract;
`--watch 5` re-audits every 5 seconds).

## Project snapshot (keep short, update when it changes)

- Game: Museum Heist, 2-player local co-op glass-carry puzzle, Godot 4.7.
- Levels: museum (full mission), playground (sandbox), test (scratch).
- Camera: dynamic co-op rig (shared when close, split when apart).
- Team: atlas, nova, pixel, prism, echo, sentinel + **hr**.
- Tools: dashboard (8765), Herdr `game-agents`, loop runner
  (`tools/loop/loop.py`).
- Open loops: UI label overhaul in progress; loop runner finishing;
  real art/audio still pending.

### 2026-12-16 · Atlas reconciliation sprint round

> "Read AGENTS.md and docs/MEMORY.md first (they hold the user's standing rules). You are one of seven agents (charters in agents/<id>.md). Only edit the paths you own. Never edit tools/dashboard/state.json, agents/performance.json, agents/calendar.json or other agents' files. Do NOT git commit; the coordinator commits. Finish with a short bullet summary of files changed + verification.
> TASK (Atlas - coordination): reconcile shared state and write a sprint note.
> 1) Read agents/agents.json and agents/state.json. Update each agent's entry in agents/state.json (status, currentTask, progress, updatedAt=now ISO) to reflect this round: nova=camera hardening, pixel=museum layout, prism=sprites from design board, echo=UI label overhaul, sentinel=QA report, hr=performance review + hiring authority, atlas=this reconciliation. Keep the JSON valid.
> 2) Write docs/STATUS.md: current sprint table (agent | task | owner paths | status), open loops, and risks.
> 3) Verify: python3 -m json.tool agents/state.json and check docs/STATUS.md renders (plain markdown).
> You own agents/agents.json, agents/state.json, docs/**. Do not touch game code."

**Rectified interpretation**

- Atlas (coordinator, owns `docs/**`, `project.config.json`,
  `agents/agents.json`, `agents/state.json`, `agents/*.md`) reconciles
  shared team state for this sprint round and publishes a sprint note;
  no game code, scenes, assets, or other agents' files are touched.
- `agents/state.json`: set every agent's `status` / `currentTask` /
  `progress` / `updatedAt` (now, ISO-8601) — nova camera hardening,
  pixel museum layout, prism sprites from the design board
  (`docs/gameidea.svg` / `docs/GAME_DESIGN.md`), echo UI label overhaul,
  sentinel QA report, hr performance review + hiring authority,
  atlas this reconciliation. Keep JSON valid and append `activity[]`.
- `docs/STATUS.md`: sprint table (agent | task | owner paths | status
  from `agents/agents.json` / `agents/state.json`), open loops, risks.
- Verify with `python3 -m json.tool agents/state.json` and a plain
  markdown check of `docs/STATUS.md`. Explicit task constraints override
  standing directives where they conflict: do not edit
  `tools/dashboard/state.json` (dashboard/loop owner syncs it) and do
  not git commit/push (coordinator commits).

### 2026-12-16 · Supervisor assignment round (Atlas)

> "Supervisor assignment (Atlas - you are the supervisor; user asked for real-studio workflow). Read docs/MEMORY.md, then the current dashboard files (tools/dashboard/) and docs/STATUS.md. 1) Write docs/ASSIGNMENTS.md: a table assigning every agent (atlas,nova,pixel,prism,echo,sentinel,hr,patch,scout,lace,mona) a concrete next task with owner paths, no overlaps. 2) Update agents/state.json currentTask for all of them. 3) Keep it short and actionable. Don't touch game code or tools/dashboard. No git commit."

**Rectified interpretation:** Atlas acts as supervisor in a real-studio
workflow: read MEMORY/dashboard/STATUS, then dispatch one concrete,
owned next task to each of the 11 agents (including dashboard UI crew
lace/mona and promoted patch/scout) with non-overlapping owner paths,
record the same tasks in `agents/state.json`, keep it short/actionable,
edit no game code or `tools/dashboard/**`, and do not git commit.

### 2026-12-16 · Blueprint interactions and visual polish

> "fix ui. We need to update more information here. So it will be very useful. मुझे लगता है कि हर एक एलिमेंट को तुम है ना स्पेस अपने मुताबिक दे दो कि वो एक रिलेटिव अपनी साइज से अच्छा दिखे. Because ये थोड़ा अच्छा नहीं दिख रहा. Yeah, this looks good. Can we make it more beautiful, more animation, and थोड़ा personality type कुछ हो जाए तो अच्छा लगेगा. मुझे idea कुछ नहीं है, but I will open up and you have freedom to improve it."

**Rectified interpretation:** improve canvas fit and card readability according to each panel's purpose; show useful panel/link/layout context; add visual personality; ensure minimap hover navigation and minimap-wheel zoom, pointer-anchored zoom, right-button panning, left-drag placement, snapping, all-side resizing, Blueprint connection editing, and selection focus work together.

**Actions taken:** implemented pointer-anchored canvas zoom, minimap hover and wheel navigation, right-button pan, snapped left-drag card placement, node connections and inspector focus. Improved fit scale and color accents, with visible panel/link/layout metadata. JavaScript syntax and whitespace checks pass; browser reload was blocked because the preview uses a local file URL, so UI interaction verification is pending.

### 2026-12-16 · Game textures and environment shader

> "Can you generate assets such as backgrounds, textures and everything and other things that are missing in the game? And any other assets that can fill up my game and look very good The secondary part would be can you create an entirely new shader for the game? That can enhance my game"

**Rectified interpretation:** audit existing game art, fill environment gaps with cohesive background/texture assets, create a new Godot shader that materially improves the in-game presentation, apply it to relevant scenes, and verify imports and scene runs.

**Actions taken:** added an animated procedural marble-and-brass gallery floor shader/material and applied it to Museum and Playground. Added seamless velvet carpet and museum wallpaper SVG textures. Godot import and headless Museum/Playground runs exited successfully; sandbox networking caused expected MCP listener warnings.

### 2026-12-16 · Roadmap to complete the game

> "Read AGENTS.md and docs/MEMORY.md first. Verify your work (godot --headless --path . --import + a headless run of each touched scene). Do not git commit. Reply with files changed + verification.
> TASK: Write docs/GAME_GOALS.md defining the roadmap to 'complete the game', using the current state (museum/playground test levels, glass carry, dynamic camera, themed UI, painted sprites, floor shader). Milestones: M1 Playable core (menu->museum->win/lose->restart, no errors), M2 Beautiful (art direction from docs/ART_DIRECTION.md everywhere: characters, props, floor, lighting, HUD), M3 Complete (2 full levels, audio, juice: particles/screen shake, pause menu, settings, web export). Each milestone: checklist with owner paths. Also update agents/state.json with every agent's current task. Keep it short."

**Rectified interpretation:** publish a short owner-mapped roadmap in
`docs/GAME_GOALS.md` (M1 playable core, M2 art-direction coverage, M3
shippable completeness) and align `agents/state.json` so every agent's
current task serves it. No git commit; verify with Godot import/headless run
and JSON validation.

**Actions taken:** wrote `docs/GAME_GOALS.md`; reassigned all 11 agents in
`agents/state.json` to roadmap tasks; Godot import, headless museum run and
JSON validation pass.

### 2026-12-16 · QA playtest smoke round 2 (Sentinel)

> "Read AGENTS.md and docs/MEMORY.md first. Verify your work (godot --headless --path . --import + a headless run of each touched scene). Do not git commit. Reply with files changed + verification.
> TASK (QA): playtest smoke of the current build. You own tests/**. Run import + all three levels + menu headless, capture every SCRIPT ERROR/WARNING (ignore MCP/RID noise), check the museum mission flow logically (read scripts: win needs both players in ExitZone with glass CARRYING), and write tests/QA_REPORT_ROUND2.md: PASS/FAIL per check, severity-tagged defects with repro, which owner should fix each. Do not fix code. Do not touch game files."

**Rectified interpretation**

- Sentinel (QA, `tests/**`) runs the round-2 playtest smoke: Godot import,
  headless menu + museum + playground + test levels, full SCRIPT
  ERROR/WARNING capture (MCP/RID noise excluded), and a mission-flow audit
  (win = both players in `ExitZone` with glass `CARRYING`, failure one-shot,
  no completion after failure).
- Deliverable: `tests/QA_REPORT_ROUND2.md` with PASS/FAIL per check,
  severity-tagged defects (repro + suggested owner), and prior-finding status.
- Constraints: diagnose only - no game code fixes, no game file edits, no
  git commit. Exit-code `0` is not evidence of a clean load (Godot exits 0
  even on a failed scene load), so PASS is judged from the log.

**Actions taken:** import and all four scene runs pass with zero SCRIPT
ERROR/WARNING; added `tests/mission_smoke.{gd,tscn}` (12/12 PASS: exit layer
wiring, both-players requirement, CARRYING guard, one-shot completion,
overstretch failure, no win after failure) and wrote
`tests/QA_REPORT_ROUND2.md`. Reported: QA2-1 flaky Tab camera-toggle probe
(2 of 4 runs), QA2-2 exit-flag asymmetry after mission end, QA2-3 very tight
glass entry corridor into the exit chamber (legal poses exist, continuous play
unproven), QA2-4 same-tick win/failure ordering nit. No game files touched;
no commit.

### 2026-12-16 · Automated solvability check + UI text review (Sentinel)

> "You are Sentinel (QA). Read AGENTS.md, docs/MEMORY.md. Write an automated solvability check for the museum level (tests/solvability_check.gd, headless): build a grid over the room, mark cells blocked by Walls collision shapes expanded by the glass half-length for a given player span, then BFS from Bob/Joe start to ExitZone for both players carrying the glass at min/target/max spans. Report PASS/FAIL per span with the blocked corridor if FAIL, in tests/SOLVABILITY.md. Also review the current UI text on the mission HUD/menu screens for clutter and list the top text fixes for Echo. Do not fix game code, do not git commit."

**Rectified interpretation**

- Sentinel (QA, `tests/**`) builds a headless solvability check for the
  museum: grid over the room, walls expanded by the glass half-length per
  player span, BFS from Bob/Joe start to the ExitZone at min/target/max
  spans, PASS/FAIL per span with the blocked corridor when FAIL, reported
  in `tests/SOLVABILITY.md`.
- Same report: a clutter review of the mission HUD and menu text with the
  top text fixes for Echo (UI owner).
- Constraints: diagnostics only - no game code fixes, no game file edits,
  no git commit.

**Actions taken:** added `tests/solvability_check.{gd,tscn}` - it reads the
real museum geometry at run time and runs two checks per span: the
prescribed conservative corridor model and an exact rigid-pair pose BFS
(both player circles + the 16 px glass rectangle vs exact wall SAT, goal
matching the Area2D overlap rule). Result at spans 290/360/430 px: all
FAIL (also at 6 px / 10° resolution). The exit chamber's only opening
(120 px at x 756-876) is staggered shut by `PillarB` + `SharpEdgeHazardB`,
so the glass cannot be carried in - a blocker for mission completion
(owner: Pixel + Nova). Also wrote the UI text review (HUD duplicates the
glass readout, permanent `SAFE BAND`, raw `IN_PROGRESS` enum, inconsistent
time formats, overlong instructions line, unpaired result titles) in
`tests/SOLVABILITY.md`. Import + headless check run clean (no SCRIPT
ERROR/WARNING); round-2 mission smoke still 12/12. No game files touched;
no commit.
