# Sprites — Bob, Joe, glass frame

## Painted set (the art the build actually uses)

Clean vector-painted PNGs, rendered from editable SVG masters in
`assets/sprites/source/`. Every file is **100×100** with a transparent
canvas and the same pivot (canvas centre), so they can be swapped
without moving any node. `scripts/gameplay/coop_player.gd` displays the
character PNGs with `scale = 0.58`; `scenes/props/museum_pedestal.tscn`
displays the pedestal at `0.8`.

| File | Use | Notes |
| --- | --- | --- |
| `bob_painted.png` | Bob idle | Oxblood head/stem, ink-plum outline, teal collar, brass belt |
| `joe_painted.png` | Joe idle | Plum-purple head/stem, board-yellow belt, teal collar |
| `bob_walk_1.png` / `bob_walk_2.png` | Bob 2-frame walk | Same canvas/pivot as idle; feet alternate |
| `joe_walk_1.png` / `joe_walk_2.png` | Joe 2-frame walk | Same canvas/pivot as idle; feet alternate |
| `frame_painted.png` | Framed exhibit art | Brass frame, parchment mat, tiny landscape, glass sheen |
| `pedestal_painted.png` | Exhibit plinth | Base sits at the texture bottom to match the collision footprint |
| `generated_sprite_atlas.png` | 200×200 contact sheet | 2×2 cuts: Bob, Joe, frame, pedestal (source overview only) |

**Readability rules applied.** The head is Ø46 in a 100 px canvas
(~27 px on screen at 0.58) with a 3 px ink outline (≈1.7 px on screen),
a two-stop radial shade, a single gloss highlight, and one high-contrast
belt per character. Detail below ~2 px was removed on purpose: Bob and
Joe stay distinguishable by silhouette *and* luminance (dark belt vs.
bright yellow belt), not hue alone.

**Walk set integration (for Nova, `scenes/actors/**`).** The frames are
art only; no actor script was touched. Simplest wiring for the existing
`Sprite2D` named `Body`: keep `centered = true`, `offset = 0`,
`scale = 0.58` and alternate `texture` between `*_walk_1.png` and
`*_walk_2.png` every ~0.12 s while the movement vector is non-zero
(idle texture when stopped). Both frames share the idle pivot, so no
offset change is needed. The same files also work as an
`AnimatedSprite2D` via `SpriteFrames` (2 frames, 8 fps, loop).

Editable masters: `assets/sprites/source/{bob_painted,bob_walk_1,bob_walk_2,joe_painted,joe_walk_1,joe_walk_2,frame_painted,pedestal_painted}.svg`.
Re-render any of them with e.g.
`rsvg-convert -w 100 -h 100 source/bob_painted.svg -o bob_painted.png`.

## Board-derived SVGs

Real sprite assets extracted from the design board `docs/gameidea.svg`
(Unmodified; read-only source). Silhouette throughout: the board's
**circle head + body stem** (`docs/GAME_DESIGN.md`, "Player figures").
The hidden `players` layer heads measure ~40×41 px (Bob `rect1`
42.07×41.20, Joe `rect3` 39.42×40.55), which is why the sprite heads
below are Ø40 — exactly the player collision diameter
(`CircleShape2D` radius 20 in `scenes/actors/player.tscn`).

All of these are plain standalone SVGs (own `viewBox`, no Inkscape
namespaces). Imported by Godot 4.7 at scale 1.0, so texture size =
`width`×`height` below. Colours are baked in — leave `modulate` white
when integrating; do not tint.

| File | Texture size | Colours (source) |
| --- | --- | --- |
| `bob.svg` | 48×64 | Head `#dd4a4d` (board map Bob, `path123`; near build `body_color` `#c4334d`), stem `#b53d3f` (≈18% darker shade, polish), accent band `#8c3226` (darkened from players-layer `rect29` `#9e5042` for contrast), white head gloss, black outline |
| `joe.svg` | 48×64 | Head `#8f33f2` (build Joe `body_color`, `museum.tscn`), stem `#752ac6` (≈18% darker shade, polish), accent band `#ddc638` (board Joe yellow, players layer `rect28` / HUD `path119` `#ddd34a` family), white head gloss, black outline |
| `glass_frame.svg` | 220×32 | Pale glass fill `#f5feff` @ 50% (players layer `rect25`), dark-teal outline `#0f4c4f` (polish-darkened from level `rect142` teal `#308586`, still used for grips/bottom shade), white top highlight; board slab was 211×17.16 (`rect2`), drawn 200×16 to match the existing `glass_frame.tscn` panel |
| `exhibit_pedestal.svg` | 160×160 | Warm limestone plinth with brass artifact marker; transparent canvas and soft ground shadow |
| `velvet_rope.svg` | 220×100 | Burgundy rope barrier with brass posts; visual dressing only |
| `gallery_plaque.svg` | 180×112 | Framed museum label with a tiny landscape tile; decorative, no readable copy baked in |
| `security_sensor.svg` | 96×96 | Brass and charcoal alarm sensor with red lens; visual prop only |

## Museum prop pack

The four additional props above extend the design board's gallery and
cooperative heist theme. They are standalone transparent SVG textures sized
for direct `Sprite2D` use. Use a corresponding `StaticBody2D`/collision shape
in the level when an item should block players or the glass; these images do
not define collision. The pedestal and rope barrier can be scaled modestly
for exhibit clusters, while the plaque and sensor work best as wall details.

Polish pass (readability at 40 px): every outline is now a uniform
2 px black stroke on integer-aligned geometry, so edges land on whole
pixels at native import size instead of greying out. The body stem is
shaded darker than the head so head/stem stay separable when the pair
is small on screen, and each head carries a small white gloss ellipse
(board figures are flat — gloss is a game-scale addition). Bob's dark
band vs Joe's bright yellow band also separates the pair in
luminance, not just hue. Canvas sizes, silhouettes and pivots are
**unchanged** by this pass, so actor integration done against the
values below stays valid.

Note on Joe: on the board mock Joe is yellow; the build recolours him
purple (`docs/GAME_DESIGN.md` l.59). Per dispatch, Joe's sprite is
purple-first with the board yellow kept as the accent band, so both
readings survive.

## Pivots (texture-space → node origin)

- **Bob / Joe** — head centre at texture `(24, 22)`; head spans
  x 4–44, y 2–42 (Ø40 = collision Ø); body stem centred x=24,
  y 36–62; accent band y 50–56. Place the head centre on the
  `CharacterBody2D` origin: `Sprite2D` with `centered = false`,
  `offset = (-24, -22)`. The stem then extends ~40 px below the
  origin — visual only, collision stays the r=20 circle. Facing is
  "up" the stem axis; rotate the sprite (not the body) if a facing
  variant is ever drawn.
- **Glass frame** — centre `(110, 16)` is the canvas centre, so a
  default `Sprite2D` (`centered = true`, no offset) pivots correctly.
  Hold/grip points are the diamond centres at texture `(10, 16)` and
  `(210, 16)` = node-relative `(−100, 0)` / `(+100, 0)`, matching
  `BobHoldPoint`/`JoeHoldPoint` in `scenes/props/glass_frame.tscn`.

## Intended node usage (for Nova — not yet wired up)

- **Player:** add a `Sprite2D` child (e.g. named `Sprite`) under the
  `Player` `CharacterBody2D` in `scenes/actors/player.tscn` with
  `texture = res://assets/sprites/bob.svg` (Joe: `joe.svg`, pivot
  above), and remove/disable the placeholder `Body` `Polygon2D`.
  Keep `CollisionShape2D` (r=20) and `NameLabel` untouched. If the
  stem sticking past the collision circle reads badly in the museum
  level, scale the sprite 0.8× rather than moving the pivot.
- **Glass frame:** add a `Sprite2D` child of `GlassFrame` in
  `scenes/props/glass_frame.tscn` with `texture =
  res://assets/sprites/glass_frame.svg` (default centring), placed
  where `Panel`/`Outline` are drawn (they are `z_index = -1`); the
  diamonds in the sprite then sit under the existing `Grip` markers
  at the hold points. Semi-transparent fill must render over the
  players — keep the sprite above the player `Sprite2D`s or accept
  the board's flat overlap; verify in `museum.tscn`. Optionally
  attach `res://assets/shaders/glass_shine.gdshader` as the sprite's
  material for a subtle travelling shine (see below).

## Glass shine shader (`assets/shaders/glass_shine.gdshader`)

`canvas_item` shader for the glass frame sprite only: a soft diagonal
band sweeps slowly across the texture (`sweep_speed` 0.06 UV/s) and
lightens pixels toward white by up to `shine_strength` (0.25),
scaled by texture alpha so the transparent fill keeps blending over
the players; alpha itself is unchanged. Tunables: `shine_strength`
(0–1, lower it if the sweep distracts during carries),
`sweep_speed`, `band_half_width`. Create a `ShaderMaterial`, set its
shader to `glass_shine.gdshader`, and assign it to the glass
`Sprite2D`'s `material` — no code changes needed. Do not apply it to
`bob.svg`/`joe.svg`.

Collision boxes from the board's `players` layer (dashed rects for
Bob/Joe/glass) are gameplay data, not pixels — they intentionally do
not appear in these sprites.

## Gallery floor shader (`assets/shaders/gallery_floor.gdshader`)

`canvas_item` shader for the full-room floor polygon in Museum and
Playground (material: `materials/gallery_floor.tres`). Dark marble
tiles with grout, thin brass inlay, static veining and a very faint
drifting sheen. The animated sweep was toned down for a calmer gallery
read: the veins no longer crawl, the light band is wider and softer, and
`sweep_strength` (default 0.30) caps how much of `sheen` the sweep may
add. Set `sweep_strength = 0.0` on the material for a completely static
floor; raise `sheen` only if a stronger polished-stone glint is wanted.
