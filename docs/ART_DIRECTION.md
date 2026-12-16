# Art direction — Museum Heist

## Direction

Move the game toward a warm, tactile **2.5D storybook museum**: readable
top-down movement and collision, with hand-painted characters, raised exhibit
props, soft contact shadows, layered wall faces, and warm pools of gallery
light. Keep gameplay silhouettes clear at the 1152×648 viewport. Use ink
plum outlines, oxblood and teal character accents, parchment stone, and aged
brass. Avoid photorealistic noise and tiny decorative detail that disappears
at play scale.

## Current implementation

- `assets/sprites/generated_sprite_atlas.png` is the generated source sheet;
  its four 100×100 cuts are `bob_painted.png`, `joe_painted.png`,
  `frame_painted.png`, and `pedestal_painted.png`.
- Bob and Joe use the new painted PNGs in `scripts/gameplay/coop_player.gd`.
- `scenes/props/museum_pedestal.tscn` pairs the pedestal art with a compact
  collision footprint. It is ready to place in level scenes.
- Museum pillars now use layered top/front polygons with warm stone caps and
  dark extruded faces. These are visible world-space depth cues, not only a
  texture swap.
- The fourth gallery stand is offset from the direct delivery lane so the
  frame can reach the exit without clipping the obstacle.
- Existing collision shapes remain the gameplay authority. Decorative art
  must not silently change obstacle boundaries.

## 2.5D scope

The current project is a 2D Godot game with top-down controls and a shared
2D physics world. This pass establishes a faux-2.5D visual treatment while
keeping those working controls, collision rules, and cameras. A full 3D
conversion would require a separate design and input/camera/physics migration;
it is not implied by these sprite and layered-scene changes.

## Asset notes

The generated source atlas is 200×200. The character cuts remain crisp at the
current small player scale, but are concept assets and should be replaced by
larger, animation-ready sprite sheets before a high-resolution release. The
generated sheet can be opened [in Canva](https://www.canva.com/M/MAHd4zIj7c8?utm_source=OC-AaBlKrqBJJNF&utm_campaign=agent_connector_create_image_asset_opened).
