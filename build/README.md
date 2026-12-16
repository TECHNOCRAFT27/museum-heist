# Museum Heist — browser build

This folder contains the exported HTML5 build (`web/index.html`).

## Run it locally

Browsers will not load the game correctly from `file://`, so serve the folder:

```bash
cd build/web
python3 -m http.server 8173
```

Then open <http://127.0.0.1:8173/> in a Chromium-based browser
(Chrome, Edge, Brave) or Firefox.

## Sharing with another player

Send the whole `build/web` folder (or the `museum-heist-web.zip` archive next
to this README) and have them run the same two commands, or upload the contents
of `build/web` to any static host (itch.io HTML5, GitHub Pages, Netlify, etc.).

No special server headers are required: this build is single-threaded and does
not use `SharedArrayBuffer`.

## Controls

- Bob: WASD
- Joe: arrow keys
- Both players must reach the exit while keeping the glass intact.

## Known engine warning

Godot 4.7.2's WebGL 2 compatibility renderer logs repeated
`WebGL: INVALID_OPERATION: bindBuffer / bufferSubData` warnings while dynamic
labels update. The scene, HUD, glass warnings, failure overlay and restart flow
all render and behave correctly in testing; the messages are engine-level console
noise, not script errors.
