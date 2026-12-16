# Review: Blueprint-style infinite canvas (Virtual Office dashboard)

- **Date:** 2026-12-16
- **Reviewer:** code-review subagent (audit only; no code was changed)
- **Scope:** `tools/dashboard/app.js`, `index.html`, `styles.css`, `server.py`
- **Snapshot audited** (the dashboard is being edited concurrently, so this is
  the exact version reviewed):
  - `app.js` md5 `0be823a9867dcb537bb760e6a2bd2401`
  - `index.html` md5 `3050218ca8ca8f6be74934c647500653`
  - `styles.css` md5 `e1016a916e65b09e179270998401dcd3`
  - `server.py` md5 `f836c2c709e743d3f160d9c06033373a`

## How this was checked

Static reading of the canvas code (pan/zoom, widget drag/resize, minimap, links,
inspector) plus these dynamic checks:

- `node --check tools/dashboard/app.js` → pass
- `python3 -m py_compile tools/dashboard/server.py` → pass
- `python3 tools/dashboard/server.py 8796`, then `curl` of every API route →
  all GET routes 200; POST validation returned the expected 400/403/409/503.
- Headless Chromium `--dump-dom --enable-logging=stderr` against
  `http://127.0.0.1:8796/` → page renders (11 desks, 16 panels), **no JS
  console errors**.
- CDP-driven interaction runs against an isolated copy of the same files
  (so the shared `state.json` was not written): board toggle, wheel zoom,
  mouse/touch/keyboard pan, fit-all, keyboard move/resize, link creation, and
  corrupted-storage reloads.

## Findings

| # | Severity | Area | Summary |
|---|----------|------|---------|
| 1 | **blocker** | normal mode / CSS | The whole widget grid is hidden unless "Visual board" is on |
| 2 | **major** | wheel zoom | Wheel over a scrollable widget zooms the board instead of scrolling the widget |
| 3 | **major** | localStorage | Corrupted `vo.blueprint-links` throws during `initLayout()` and stops all later init |
| 4 | minor | resize | Resize deltas ignore board zoom |
| 5 | minor | resize | North/west resize at the clamp moves the anchored edge |
| 6 | minor | persistence | Viewport is written to localStorage on every pointer move |
| 7 | minor | minimap | Fixed 2400x1800 minimap world cannot show/navigate to arranged or dragged widgets |
| 8 | minor | context menu | Right-click menu is blocked inside text fields in board mode |
| 9 | minor | a11y | Node selection, inspector and link creation are mouse-only; minimap is pointer-only |
| 10 | minor | links | Links cannot be deleted or inspected |
| 11 | minor | drag handle | Grip is both HTML5-draggable and pointer-dragged |
| 12 | minor | server | Local-only gate covers `/api/*` but not static files (`state.json` is readable remotely if bound to `0.0.0.0`) |
| 13 | minor | server | `Origin == Host` check is bypassable with DNS rebinding |
| 14 | minor | server | `POST /api/state` accepts any JSON object (no state schema validation) |

---

### 1. BLOCKER - the dashboard shows no widgets in its default mode

**File/area:** `styles.css:258-259`, `index.html:44`, `app.js:965-985`

`.board-viewport { display: none; }` and `#widget-grid` lives *inside*
`#board-viewport`. The only rule that shows it is
`body.visual-board .board-viewport { display: block; }`, and `visual-board` is
only set when `localStorage['vo.board-mode'] === 'true'` (`app.js:965`) - board
mode starts off. On a fresh browser (verified with cleared localStorage) the
page below the top bar is empty: `viewportDisplay: "none"`, all 16 widgets
hidden. The same load also applies `transform: translate(30px,24px) scale(1)`
to the grid and inline `left/top` to every widget (`saveBoardPositions()` at
`app.js:982-985`), which would offset the normal grid layout if the viewport
were simply made visible.

**Repro:** clear site localStorage, load the dashboard, observe that only the
top bar and footer render.

**Fix:** keep the regular grid outside the board viewport (or show the
viewport by default and only apply board positioning/transform when
`visual-board` is active). `saveBoardPositions()`/`applyBoard()` should not
write board coordinates or the grid transform in normal mode.

### 2. MAJOR - wheel over a widget zooms the canvas instead of scrolling it

**File/area:** `app.js:1059`

The viewport wheel handler only skips `input,select,textarea,[contenteditable]`.
Wheel events from scrollable widget content (`.widget-body`, `.task-list`,
`.log`, prompt output, HR feed, ...) bubble to the viewport and are
`preventDefault()`ed, then zoom the board. Verified in the browser: wheeling
over an overflowing task list changed the board scale (0.319 -> 0.290) while
the list's `scrollTop` stayed 0, so panel content cannot be scrolled by wheel
in board mode.

**Repro:** enter Visual board, hover the task board backlog list, wheel down.

**Fix:** also ignore the wheel when the event target is inside a scrollable
element that can scroll in that direction (or when `closest('.widget-body,
.task-list, .log, .prompt-output, ...')` matches), and let that element scroll.

### 3. MAJOR - corrupted link storage aborts dashboard initialisation

**File/area:** `app.js:951` (`links`), `app.js:1086` (`drawBlueprint`)

`vo.blueprint-links` is parsed without validating that it is an array of
pairs. `drawBlueprint()` does `for (const [a,b] of links)` and is called from
`applyBoard()` during `initLayout()`. If the stored value is `{"a":1}` (or an
array containing numbers/null), the loop throws
`TypeError: links is not iterable`; `initLayout()` aborts, so `init()` never
reaches fullscreen, notes, tuning, prompt compiler, model routing, Herdr
dispatch, visualisations or polling. Verified by reloading with that stored
value: `tuningStatus` stayed at "Loading saved tuning…" and the exception was
logged.

**Repro:** `localStorage.setItem('vo.blueprint-links', '{"a":1}')`, reload.

**Fix:** validate in the reader - `Array.isArray(parsed)`, keep only
`[a,b]` string pairs whose ids exist - and fall back to `[]`. Also guard
`links.length` in the board info text.

### 4. MINOR - resize ignores board zoom

**File/area:** `app.js:833-844` (pointer resize), `859-873` (keyboard resize)

Grip movement divides the pointer delta by `board.scale`
(`app.js:1150`), but resize uses raw `e.clientX - startX` as a pixel size delta.
At 32% zoom a 70 px pointer drag changes the widget by 70 local px (~22 screen
px); at 250% it changes ~3x faster than the pointer. Divide `dx/dy` by
`board.scale` when the board is active.

### 5. MINOR - north/west resize keeps moving the anchored edge at the clamp

**File/area:** `app.js:837-841`, clamp at `774-775`

For `w/n` handles `x` (or `y`) is advanced by the full pointer delta while the
width/height is clamped to `MIN_W`/`MIN_H` or the window maximum. Past the
clamp the opposite (anchored) edge slides. Clamp the offset so
`x + width` (and `y + height`) stays constant.

### 6. MINOR - viewport persisted on every pan/zoom frame

**File/area:** `app.js:963,980`

`persistViewport()` runs inside `applyBoard()`, which runs on every
`pointermove` during pan and every wheel tick. This is a synchronous
`localStorage.setItem` per frame. Debounce it (e.g. save on `pointerup` / after
150 ms of inactivity).

### 7. MINOR - minimap uses a fixed 2400x1800 world

**File/area:** `app.js:975` (world size), `app.js:1016-1032` (`arrangeBoard`)

Widgets are drawn and navigated in a hard-coded 2400x1800 world. `arrangeBoard`
lays widgets out in 1-3 columns using each widget's real height: at 3 columns,
16 widgets at ~388 px pitch reach y ~2328; at 1 column (narrow screen) y
~6200. Everything past y=1800 is invisible on the minimap and cannot be
reached by hovering it. The same applies to widgets dragged beyond the fixed
world. Derive the world bounds from the widgets' board positions/sizes.

### 8. MINOR - right-click menu blocked inside text fields in board mode

**File/area:** `app.js:1061`

The viewport `contextmenu` handler prevents the default menu for every target
in board mode, including the notes textarea and prompt textarea, so
right-click paste is unavailable there. Skip targets inside `input, textarea,
[contenteditable]`.

### 9. MINOR - mouse-only node selection / linking / minimap

**File/area:** `app.js:1055-1057`, `1087-1090`

Pan, zoom, widget move and resize all have keyboard paths (verified), but
selecting a node to open the inspector, creating a link, and navigating via
the minimap require a pointer. Widgets are not focusable, so there is no
keyboard route to the inspector. Add focusable nodes with Enter/Space select,
a keyboard link flow, and keyboard navigation for the minimap (or drop it as
a decorative overview).

### 10. MINOR - links cannot be edited or removed

**File/area:** `app.js:1087-1088`

"Connect nodes" only appends. There is no delete, no list in the inspector,
and no undo; the only way to remove a link is clearing localStorage. The
inspector also does not show which links belong to the selected node.

### 11. MINOR - grip is simultaneously HTML5-draggable and pointer-dragged

**File/area:** `app.js:1150-1163`

The grip has `draggable="true"` and `dragstart/dragend` reorder listeners, while
`pointerdown` starts a pointer-capture drag in board mode. Native drag can steal
the gesture/cancel the pointer sequence. This could not be proven in headless
Chromium (see limitations), but the two mechanisms should not share one handle:
set `draggable=false` in board mode, or use one path only.

### 12. MINOR - local-only gate does not cover static files

**File/area:** `server.py:235`

`do_GET` rejects non-loopback clients only for paths starting with `/api/`.
`SimpleHTTPRequestHandler` still serves the dashboard and every file in
`tools/dashboard`, including `state.json` (verified `GET /state.json` -> 200).
The README documents `--host 0.0.0.0`; on that setup remote clients can read
`state.json`/godot errors but not call the API. Either never document/allow a
non-loopback bind or also gate static serving.

### 13. MINOR - Origin/Host comparison does not stop DNS rebinding

**File/area:** `server.py:343-346`

`origin.split('//')[1].split('/')[0] == Host` passes when a malicious page's
hostname resolves to 127.0.0.1 (rebinding): the browser sends
`Host: evil.example` and `Origin: http://evil.example`. Compare the Origin
against an explicit allowlist (`127.0.0.1`, `localhost`, the configured port) or
use a per-session CSRF token. (The JSON content type does stop ordinary
cross-origin form posts.)

### 14. MINOR - `POST /api/state` has no schema validation

**File/area:** `server.py:496-508`

Any JSON object up to 1 MB replaces `state.json`. The dashboard normalises on
read, but a bad writer (other agent/tool) can silently corrupt the shared state
file. Validate at least `version`, `agents` (array of objects with `id/name`) and
`log` (array), or reject with 400.

## Verified working

- **Pointer-anchored zoom math is correct**: after a wheel zoom the world point
  under the cursor was unchanged (0 px error).
- **Fit all works on the current snapshot**: at 1440x900 all 16 widgets ended
  fully inside the viewport with no overlapping pairs; entering board mode
  auto-arranges when saved positions overlap.
- **Panning**: left-button drag on empty canvas pans; touch drag pans; the
  viewport arrow-key pan works (40 px step, 100 px with Shift). Right-button
  does not pan (matches the current README).
- **Keyboard move/resize**: focus a grip and press arrows moves the widget in
  board mode; focus a resize handle and press arrows resizes it (Shift =
  larger step); double-click on a handle resets that widget's size; clicking a
  handle does not collapse the widget.
- **Touch scrolling of panel content still works** despite
  `touch-action:none` on the viewport (Chrome resolves touch-action at the
  inner scroll container).
- **Server**: every GET route answered 200; invalid tuning values, oversized
  values, split<=merge, bad model routing, unknown Herdr agent, cross-origin
  POST and unknown routes returned 400/403/409/404 as appropriate. The OpenAI
  key is read only from the environment and is never returned by any route
  (`/api/ai/status` returns only `configured`; missing key returns 503 on
  translate). State writes use a lock + temp file + replace.

## Limitations / not verified

- **Pointer drag/resize of widgets could not be verified headlessly.** CDP
  synthetic mouse events lose pointer capture on the first move even on
  `about:blank`, so the drag/resize sequence never reaches the handle. This is
  an automation-environment limitation, not an app defect. Codex's own docs
  also say these interactions were never browser-verified. A real-browser
  click-drag test (grip move, 8 resize handles at 25%/100%/250% zoom) is still
  needed.
- Pinch-zoom on touch devices is not implemented (only one-finger pan plus the
  zoom buttons); real touch hardware was not available.
- The concurrent editor changed `server.py` during this review (the
  `OverflowError` on a huge tuning integer was reproduced at 19:51 and fixed in
  the audited snapshot); line numbers may drift as edits continue.
