# Lace notes — dashboard problem list

Read-only review while Codex owns tools/dashboard/**. Sources: tools/dashboard/app.js, tools/dashboard/server.py, docs/DASHBOARD_VIZ.md. Fix in priority order after handoff.

## P0 — data loss / security
- `server.py:58-65,336` — SimpleHTTPRequestHandler serves ROOT, so `state.json` (plus `godot_errors.json`, `__pycache__`, task txt) is readable at `/state.json` even when `/api/*` is loopback-only, and directory listing is on. Deny those paths or move private data out of ROOT.
- `server.py:343-346` — the POST origin check compares Origin to Host, both attacker-controlled; DNS rebinding to 127.0.0.1 passes it. Validate Host against {127.0.0.1, localhost, ::1} instead.
- `app.js:216-258` — state loads once and POSTs blindly, so two dashboard tabs silently overwrite each other. Poll `/api/state` (revision/mtime), merge or warn before saving; BroadcastChannel for same-origin tabs.
- `app.js:240-257` — on an HTTP 5xx, loadState falls back to stale localStorage and the next saveState overwrites the newer server copy. Fall back only on network errors; go read-only on HTTP errors.
- `server.py:374-375` — `_read_tuning()` can raise there, uncaught, dropping the connection. Wrap it and return a JSON error.
- `app.js:962-978` — applyBoard() writes localStorage and re-reads every widget's offsetWidth on each pointermove (pan/zoom) → jank. Debounce persistViewport and cache rects for the minimap.

## P1 — polling races
- `app.js:1562-1568` — three independent timers; the on-screen countdown only represents the Herdr poll while HR/errors/progress drift and bunch after tab throttling. Use one timestamp-based scheduler for all polls per tick.
- `app.js:620-636` — pollHR returns on an unchanged signature before updating the freelancer pool, so that line goes stale. Include the pool in the signature or update it before the early return.
- `app.js:221-229` — pendingSave is cleared before the POST; a failed request is never retried and no error is shown. Keep the snapshot, retry with backoff, show save status.
- `app.js:721-731` — the countdown assumes 1s intervals; hidden-tab throttling desyncs it. Compute from Date.now() and resync on visibilitychange.

## P2 — resize / drag / board
- `app.js:833-844,859-873` — resize deltas are screen px but widget size is layout px, so drags are exaggerated at board zoom ≠ 1. Divide dx/dy by board.scale.
- `app.js:830-851` — pointermove/up are bound to the handle and rely on setPointerCapture; without capture the widget stays stuck in `.resizing`. Add window-level move/up/cancel listeners.
- `app.js:839-840,866-871` — west/north resize and drag can push a widget off-screen with no clamp and no recovery except double-click. Clamp translate to the viewport (or add "reset position").
- `app.js:853-858` — double-click reset deletes the size but never calls persistBoardWidgets(), so the board store keeps the old w/h. Call it after reset.
- `app.js:1072,1076` — wire endpoints and focus use hardcoded 440×180 / 210×160; lines detach after any resize. Use offsetWidth/offsetHeight.
- `app.js:1045` — wheel zoom hijacks scrolling over scrollable widget content (activity log). Skip when the target is inside an overflow:auto/scroll element.
- `app.js:1042` — minimap pointermove pans with no button held, so hovering jumps the board. Require a button or click-drag.
- `app.js:1136,1056-1058` — grip move and viewport pan only clear state on pointerup on the same element; releasing elsewhere leaves `.moving`/`.panning` stuck. Use window listeners.

## P3 — a11y
- `app.js:790-797` — 8 resize buttons × 16 widgets = 128 extra tab stops. Use one handle plus arrow keys, or roving tabindex.
- `app.js:1303-1306` — brain-canvas selection is mouse-only despite role="img"; the minimap is likewise pointer-only. Make both focusable with arrow-key navigation and a text fallback.
- `app.js:382-384` — desks use role="button" + aria-pressed for single-select; radiogroup/aria-checked or listbox/option is the correct pattern.
- `app.js:965` — toggling board mode hides the toolbar while focus may sit inside it; move focus to #board-mode-btn when hiding.
- `app.js:727-730` — countdown text updates every second with no live-region policy; mark it aria-hidden and announce refreshes once.

## P4 — doc drift
- `DASHBOARD_VIZ.md:17,26-36,42` — says 7 agents (roster is 11), omits tuning/prompt/models/errors/progress/board widgets, and claims one 3s cycle; update after the fixes land.
