# Game design board

Source of truth: [`gameidea.svg`](gameidea.svg) — the original Inkscape
design board (1920×1080). This file is a readable transcription of it;
where the board and the current build differ, both are noted.

![Game idea design board](gameidea.svg)

## Layers in the SVG

| Layer | Visible in SVG | Contents |
| --- | --- | --- |
| `gamescreen` | yes | display panel, per-player control diagrams, compass, gap meter, switch widget |
| `hud` | yes | Bob POV screen + Joe POV screen mockups, player figures |
| `map layout` | yes | top-down map sketch (drawn past the artboard edge) |
| `players` | no (`display:none`) | bob / joe / glass frame with their collision boxes |
| `gameplay loop` | no (`display:none`) | core loop notes, gap rules, future-feature ideas |

## Core loop (from the `gameplay loop` layer)

- "Bob can move forward and backward; Joe can turn left or right."
  *Current build differs:* both players currently move freely top-down
  (Bob WASD, Joe arrow keys) — tank-style controls are a design option
  recorded here, not implemented.
- "They need to cooperate together in order [to] move [the] glass frame."
- "Deliver [the] glass frame from A to B position without [the] glass
  getting broken; avoid sharp edge[s] and any other thing[s] which
  break glass."
- Future ideas noted on the board ("if time allow we can add"): traps
  to break the glass, and Minecraft-like mobs (creeper, zombies,
  skeleton). **Not in the current build.**

## Win / lose rules (gap rules)

Transcribed from the board's `if / elif / else` note:

- gap **positive** (players too far apart) → drop glass frame, it breaks
- gap **negative** (players too close) → "smash!", glass frame breaks
- else → play the game

*Current build:* the HUD shows the gap against a 4.0 m target
(`GLASS x.xx m SAFE … gap … vs 4.0 m target`), and the glass breaks on
collision with museum obstacles/walls. Dropping/smashing from excessive
gap alone is the board's rule — check `scripts/gameplay/glass_frame.gd`
and `mission_controller.gd` for what is actually enforced today.

## Screens & HUD (the `hud` + `gamescreen` layers)

- **Split POV screens:** one panel labelled "bob pov screen", one
  "joe pov screen", each showing that player's view of the room and the
  partner. → Implemented as the dynamic camera rig
  (`scenes/camera/split_screen_rig.tscn`: one shared view when the pair
  is close, auto-split side-by-side or stacked when they spread, each
  half framing both players for collaboration; Tab toggles auto mode).
  Note the mock's side labels are swapped ("joe side" over the red Bob
  figure, "bob side" over the yellow Joe figure) — in the build's
  side-by-side split the left half is Bob's, right half is Joe's.
- **Player figures:** big circle head + body stem (red Bob, yellow Joe
  in the mock; the build currently uses red/purple circles). Collision
  boxes for bob, joe and the glass frame are drawn in the `players`
  layer.
- **Control diagrams:** forward / backward / left / right pads drawn for
  both players ("bob controls", "joe controls").
- **Centre display panel:** a compass, a switch-control/position widget,
  "you are 200 meter away [from the] drop point", and a
  "gap btw player: 0 m" meter between the two player markers.

## Map layout sketch

Top-down sketch with obstacle blocks and bob/joe start markers. The
current `museum`, `playground` and `test` levels in `scenes/levels/`
are playable interpretations of it, not traced copies.

## Editing the board

Open `docs/gameidea.svg` in Inkscape. Keep artwork in this one file —
if a layer's intent changes, update the transcription above in the same
commit. Reference renders/photos for the game belong in
`assets/reference/`; the design board itself lives here in `docs/`.
