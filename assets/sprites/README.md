# Sprites — Bob, Joe, glass frame

Real sprite assets extracted from the design board `docs/gameidea.svg`
(Unmodified; read-only source). Silhouette throughout: the board's
**circle head + body stem** (`docs/GAME_DESIGN.md`, "Player figures").
The hidden `players` layer heads measure ~40×41 px (Bob `rect1`
42.07×41.20, Joe `rect3` 39.42×40.55), which is why the sprite heads
below are Ø40 — exactly the player collision diameter
(`CircleShape2D` radius 20 in `scenes/actors/player.tscn`).

All three are plain standalone SVGs (own `viewBox`, no Inkscape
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
