# GAME_GOALS — roadmap to complete Museum Heist

Current state (2026-12-16): playable museum mission, playground sandbox and
test scratch; joint Bob/Joe glass carry with gap/tilt break and target
delivery; dynamic co-op camera; themed menu/HUD/result overlay; painted
Bob/Joe/frame/pedestal sprites; gallery floor shader; web export preset.
Missing: audio, pause menu, juice, a second real level, full art coverage.

Owner paths come from `agents/agents.json`. New paths (`assets/audio/**`,
`materials/**`) need an Atlas ownership update before first use. Sentinel QA
(`tests/**`) gates every milestone.

## M1 - Playable core
Goal: menu -> museum -> win/lose -> restart, no errors.

- [ ] Menu Play opens the museum; result screen reloads or returns to menu cleanly - echo (`scenes/ui/**`, `scripts/ui/**`)
- [ ] Win fires once (both players + carried glass in ExitZone); lose fires once for every break reason - nova (`scripts/gameplay/**`)
- [ ] Esc pause: Resume / Restart / Main menu, mission clock frozen - echo (`scenes/ui/**`, `scripts/ui/**`)
- [ ] Museum route completable start -> exit for two carriers, no collision dead ends - pixel (`scenes/levels/**`)
- [ ] Headless smoke test menu -> museum -> complete -> restart - sentinel (`tests/**`)
- [ ] Zero SCRIPT ERRORs on import and every level run - patch (Atlas-named files only)

## M2 - Beautiful
Goal: `docs/ART_DIRECTION.md` everywhere.

- [ ] Characters: final Bob/Joe sheets (idle, walk, carry) replacing concept cuts - prism (`assets/sprites/**`)
- [ ] Props: painted pedestals, plaques, ropes and sensors placed with collisions - prism (`scenes/props/**`) + pixel (`scenes/levels/**`)
- [ ] Floor, walls, carpet: shader + textures in every room - prism (`assets/shaders/**`, `assets/textures/**`, `materials/**`)
- [ ] Lighting: warm gallery pools, contact shadows, vignette at 1152x648 - prism (`assets/shaders/**`) + nova (scene wiring)
- [ ] HUD, menu, result overlay: UiTheme tokens, readable at play distance - echo (`scenes/ui/**`, `scripts/ui/**`)
- [ ] Glass reads as fragile, valuable glass (shine + transparency) - prism (`assets/shaders/**`)

## M3 - Complete
Goal: shippable game.

- [ ] Second full level with its own route, props and target - pixel (`scenes/levels/**`)
- [ ] Audio: footsteps, glass creak/break, win/lose stingers, menu music - prism (`assets/audio/**`) + nova (playback in `scripts/gameplay/**`)
- [ ] Juice: break particles, screen shake, carry feedback - nova (`scripts/gameplay/**`) + prism (effect assets)
- [ ] Pause + settings (hints, volumes, fullscreen) persisted via SettingsStore - echo (`scenes/ui/**`, `scripts/ui/**`)
- [ ] Fresh web export in `build/web/` and browser playtest - sentinel (`build/**`) + atlas (`export_presets.cfg`, `docs/**`)
- [ ] Final QA pass, README/CHANGELOG, version 1.0.0 - sentinel + atlas (`docs/**`)

Done = all boxes checked, Sentinel QA green, web build playable.
