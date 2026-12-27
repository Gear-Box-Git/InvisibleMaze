# Plan

## How the code is laid out

| Folder | What it does | Rule |
|---|---|---|
| `src/core` | Rules: maze, session, garden data | No DOM, no Three.js, no wall clock. Tested in `tests/` |
| `src/content` | The campaign, one file per place (a `Chapter`), and where each lies on the world map (`world.ts`) | Plain data |
| `src/render` | The picture: world, walls, walker, prints, door, camera | Reads the session, never changes it |
| `src/features` | One file or folder per feature | Listed in `index.ts` |
| `src/audio` | Synthesised sound | |
| `src/ui` | HUD, screens, styles | |
| `src/app` | Wires it together: app, game, input, progress, modes | |

Tile and world coordinates are explained at the top of `src/core/grid.ts`.

### Adding a feature
1. Write `src/features/<name>.ts` that exports a `GardenFeature`. `applies(spec)` says which gardens have it. `start(ctx)` gets the session, view, HUD and sound, and returns `update` and `dispose`. `lantern.ts` is the model.
2. Add one line to `src/features/index.ts`.
3. Put rules that can be tested without a picture in `src/core/rules/<name>.ts`.

Useful hooks:
- `session.events`: phase, step, arrive, bump, lantern, caught, restart, won. From the ground: carried, slidInto, warp, bell, doorAsleep, gates, sink
- `session.ground`: what the tiles do (`core/ground.ts`): ice, pads, pools, turning stones and gates, bells. Ask `ground.shut(cell, dir)` whether a way is closed, not the maze alone
- `session.push(dir)`: move the walker one tile without it being their step, as wind does
- `session.route()`: the shortest way to the door from here, with everything the ground does. For tools and tests
- `session.fail('moth')`: end the attempt. The walker is scared out of the garden (`core/rules/flee.ts`, `render/flee.ts`), whatever the hazard, and the garden starts again after `session.caughtTime`
- `session.held = true`: keep the walker on its tile for now, as rain does
- `session.position`: where the walker is, mid-step included
- `view.walls.addReveal(x, z, radius, strength)`: show walls in a circle. Move it by setting its fields
- `view.walls.runs`: every wall, for example to splash rain on
- `view.footprints.wash(amount, at?)`: fade the prints, everywhere or by place
- `view.stage.extraFrame`: points the camera must also fit, such as a tower
- `hud.say(text)`, `hud.slot`: messages and small readouts
- `session.save()` and `session.resume(saved)`: put an attempt away and pick it up again
- `spec.oneAttempt`, `session.over`: no starting again; being caught ends the garden
- `stage.photograph(w, h)`: the scene as a canvas in any size
- `sfx.tone(...)`, `sfx.hush(...)`: build a sound; the last argument is left or right
- `sfx.scene(theme)`: music and surroundings; every garden does this for itself
- `new Walker('#2f8fd8')`: a walker in another coat

### Adding a garden or a place
1. Add the garden to its file in `src/content/chapters/`. `node tools/seeds.mjs` looks for mazes as hard as the place's others; `node tools/difficulty.mjs` compares them all.
2. A new place is a new chapter file, one line in `gardens.ts`, a spot in `content/world.ts` and an emblem in `render/emblems.ts`. `after` names the places that open it.
3. Never rename or remove a garden's id: saved stars hang on it.

A new way to play is one entry in `src/app/modes.ts`; the title screen lists it, and `?mode=<id>` opens it. For the rest use:
- `app.playOwn(spec, {...})`: a garden outside the campaign, with the shared pause panel. See `OwnGame` in `app.ts`
- `app.show(close)`: replace the current screen
- `app.makeRoom()`: slide the garden aside for a result panel
- CSS `var(--panel)`: panel colour, teal by day and purple at night (set by `data-theme` on `#ui`)

### Lookout mode
`src/lookout/`: `lobby.ts` (choosing, codes), `link.ts` (joins two screens), `play.ts` (runs the gardens), `tower.ts` (tower and beam), `controls.ts` (lamp, shared screen), `screens.ts`. The walker's screen runs the rules and sends each attempted step; the lookout's screen replays them in its own copy (`Replay` in `core/rules/lookout.ts`). If a rule in `session.ts` or `maze.ts` changes, raise `VERSION` in `link.ts`.

It runs on `app.playOwn` with `input: false`, `tick` and `restart`.

### Seeing what you made
`tools/harness.mjs` opens the game with the clock stopped, steps it, plays it and takes pictures. `?garden=night-3` opens one garden directly. `tools/listen.mjs` records the music, a few played gardens and every effect to `shots/sound/`, and measures how loud they are.

## Where each part lives

| Part | Files | Check it with |
|---|---|---|
| Core loop | `core/session.ts`, `core/maze.ts`, `render/`, `features/lantern.ts` | `tools/smoke.mjs`, `tools/tour.mjs`, `tools/tour-phone.mjs` |
| Rain | `features/rain.ts`, `render/rain.ts`, `core/rules/rain.ts` | `tools/smoke-rain.mjs`, `tools/tour-rain.mjs` |
| Moth | `features/moth.ts`, `render/moth.ts`, `core/rules/moth.ts` | `tools/tour-moth.mjs` |
| Lookout | `lookout/`, `core/rules/lookout.ts` | `tools/lookout.mjs` |
| Ice, pads, pools, gates, bells | `core/ground.ts`, `render/tiles.ts`, one file each in `features/` | `tests/ground.test.ts`, `tools/campaign.mjs` |
| Wind, fireflies, cat | `core/rules/`, `features/`, `render/leaves.ts`, `render/cat.ts` | `tests/air.test.ts`, `tools/campaign.mjs` |
| World map and garden maps | `render/seaMap.ts` (shared), `worldMap.ts`, `gardenMap.ts`, `emblems.ts`, `ui/screens/world.ts`, `map.ts` | `tools/smoke-menus.mjs` |
| Menus, progress | `ui/`, `core/campaign.ts`, `app/` | `tools/smoke-menus.mjs` |
| Daily maze | `daily/`, `core/rules/daily.ts` | `tools/daily.mjs` |
| Music and sound | `audio/`, `features/soundscape.ts` | `tools/listen.mjs` |
| Windows program | `desktop/`, `tools/windows.mjs` | `npm run windows` |
| Android app | `android/`, `app/android.ts`, `tools/android.mjs` | `npm run android`, `tools/smoke-android.mjs` |
| Builds on GitHub | `.github/workflows/build.yml`, `tools/check-windows.mjs` | The Actions page |
| Whole campaign | `content/` | `tools/campaign.mjs` (add `pictures` for one of each garden), `tools/difficulty.mjs`, `tools/seeds.mjs`. `tools/player.mjs` is the pretend player the last two use |
