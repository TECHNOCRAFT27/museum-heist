# Mona notes — Gallery Nocturne dashboard + game HUD (notes only)

## Theme (theme-factory: custom theme, no preset fits the museum brief)
**Gallery Nocturne** — a museum wall of specimen labels: warm plum-black ink, one brass accent, patina for live, oxblood only for failure.
- Ink ground `#0C0B0E`, wall `#141216`, raised `#1C1A1F`, hairline `#2A262D`, strong `#3A3540`
- Parchment `#E8E2D4`, dim `#BFB8A8`, muted `#8C8578`
- Brass `#C8A15C`, bright `#E6C583`, dim `#876B39`
- Live `#7FAE97`, idle stone `#9A979B`, blocked `#C2665C`
- Best used for: control rooms and editorial dashboards that should feel like a gallery, not SaaS.

## Type (two families, no mono)
- Display: Iowan Old Style / Palatino / Georgia serif, for widget titles, stat numbers, verdicts.
- UI: system-ui sans for everything else; numbers get `font-variant-numeric: tabular-nums`.
- Scale: 32/1.05 600, 20/1.15 600, 16/1.25 600, 14/1.55 400, 12.5/1.4 600, 11/1.4 400, 9.5/1.3 500 (canvas axes only).
- Sentence case everywhere; no tracked all-caps labels.

## Widget header pattern
- 44px header: 4px brass square, serif title (sentence case, ellipsis), one quiet status word (patina when live), then grip/collapse at 24px revealed on hover or focus-within.
- Hairline bottom in `--line-soft`, fading out over the last 16px; card gets one inset top highlight and no drop shadow.
- Card: radius 10, padding 16, border `#2A262D`; hover only raises the border to `#3A3540`.

## Chart legibility (viz.js)
- Shared: sans labels with tabular numerals, round swatches, legend rows in sentence case; print a value only where it changes.
- Pulse: 88px label rail (name 11.5/600, status 9.5 lowercase); lanes at least 24px; wave 1.5px at .85, fill at most .15; solid baseline at .06; ticks every 10s with "now" at the right; hover crosshair reads "nova, working".
- Brain: node r 9–13 by XP; labels at alternating radii; selected gets a brass ring while others dim to .35; blocked gets an oxblood dashed halo; tool labels sit outside the orbit with leader lines; centre "MH" in serif.
- XP: sorted desc; 8px bars; 1px track border; gridlines labelled only along the top; "Lv 3" in sans, XP right-aligned tabular; top three brighter at the same hue; hover row lightens 3%.
- Timeline: grid every 3h, labels at 0/6/12/18/24; 8px shift bars (fill .4, border .85 of the agent colour); lunch as an ink notch; brass now line with a time pill; off days dashed at .05; rows at least 18px.

## Hover/focus
- Focus-visible: 2px brass ring, 2px offset, on every interactive element.
- Buttons: hover gets a brass-dim border and bright text; active translates 1px down; disabled stays at .4.
- Desks: hover changes the border only; selection is a 1px accent ring, not a scale; the working glow stays on the monitor.
- Canvas: focusable with a ring; hover highlights the exact row or node; arrow keys move the selection.

## Cut
- Rainbow per-widget accent stripes and glows; the mono family; all-caps tracked labels; page-wide grain above text (scope it to the background at .02); stacked animations (bob plus glow plus dots); uniform card shadows and gradient washes; duplicate hints, middle-dot meta strings, arrows appended to buttons; hover-lift on every card.

## In-game HUD / result overlay (echo owns scenes; notes only)
- Match ART_DIRECTION: parchment `#E7DCC3`, stone `#CBBFA8`, ink plum `#2A1B2B`, oxblood `#7A2E2E`, teal `#2F6F66`, brass `#B08A3E`, light `#F2D9A6`.
- HUD: border-only parchment plaques (no heavy panels), 2px ink-plum outline, brass corner brackets; bottom-centre tilt meter (teal safe band, oxblood danger, brass needle) plus carry and distance in tabular sans; objective top-left; keep the safe band clear at 1152×648.
- Result overlay: plum scrim `rgba(20,16,20,.72)`; centred parchment card with a double ink rule and brass brackets; serif verdict ("Heist complete" in teal, "Glass shattered" in oxblood); sans stat rows (time, distance, tilt hits); one brass primary button.
