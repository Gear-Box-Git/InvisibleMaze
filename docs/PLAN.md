# Plan

## How the code is laid out

| Folder | What it does | Rule |
|---|---|---|
| `src/core` | Rules: maze, session, garden data | No DOM, no Three.js, no wall clock. Tested in `tests/` |
| `src/content` | The campaign, one file per chapter | Plain data |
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
- `session.events`: phase, step, arrive, bump, lantern, caught, restart, won
- `session.fail('moth')`: end the attempt; the garden starts again by itself
- `session.position`: where the walker is, mid-step included
- `view.walls.addReveal(x, z, radius, strength)`: show walls in a circle. Move it by setting its fields
- `view.walls.runs`: every wall, for example to splash rain on
- `view.footprints.wash(amount)`: fade the prints
- `view.stage.extraFrame`: points the camera must also fit, such as a tower
- `hud.say(text)`, `hud.slot`: messages and small readouts
- `new Walker('#2f8fd8')`: a walker in another coat

A new way to play is one entry in `src/app/modes.ts`; the title screen lists it, and `?mode=<id>` opens it. For the rest use:
- `app.playOwn(spec, {...})`: a garden outside the campaign, with the shared pause panel. See `OwnGame` in `app.ts`
- `app.show(close)`: replace the current screen
- `app.makeRoom()`: slide the garden aside for a result panel
- CSS `var(--panel)`: panel colour, teal by day and purple at night (set by `data-theme` on `#ui`)

### Lookout mode
`src/lookout/`: `lobby.ts` (choosing, codes), `link.ts` (joins two screens), `play.ts` (runs the gardens), `tower.ts` (tower and beam), `controls.ts` (lamp, shared screen), `screens.ts`. The walker's screen runs the rules and sends each attempted step; the lookout's screen replays them in its own copy (`Replay` in `core/rules/lookout.ts`). If a rule in `session.ts` or `maze.ts` changes, raise `VERSION` in `link.ts`.

It runs on `app.playOwn` with `input: false`, `tick` and `restart`.

### Seeing what you made
`tools/harness.mjs` opens the game with the clock stopped, steps it, plays it and takes pictures. `?garden=night-3` opens one garden directly.

## Done
- Look, walk, bump, footprints, door, result with three stars
- Lantern
- Day, rain and night palettes
- Keyboard, swipe and tap
- First steps and Courtyard chapters; Rain and Night have their mazes but not their feature
- Basic sound
- Title, garden map, pause, settings, how it works, result; stars and settings saved; gardens opening two ahead

## Still to build, side by side

Each piece owns the files named. Outside them, keep changes small.

| Piece | Builds | Owns |
|---|---|---|
| A. Rain | Showers that pass over, drops splashing on wall tops, floor rings, prints washing away, rain sound | `features/rain.ts`, `core/rules/rain.ts`, `content/chapters/rain.ts` |
| B. Moth | Sleeping moth, flight to the light, landing on the walker, night tuning | `features/moth.ts`, `render/moth.ts`, `core/rules/moth.ts`, `content/chapters/night.ts` |
| C. Lookout | Tower, blue walker, lamp beam, two screens (join by code or link), one-room play | `core/rules/lookout.ts`, `src/lookout/`, one line in `app/modes.ts` |
| E. Daily maze | Same garden for everyone by date, one attempt, share picture of prints over walls | `src/daily/`, one line in `app/modes.ts` |
| F. Sound | Music and ambience for day, rain and night, richer effects, volume control | `src/audio/` |

C and E bring their own style file so that `style.css` stays with the menus. Shared files (`features/index.ts`, `app/modes.ts`) get one line each.

Last, after all six are in: play the whole campaign from a fresh save, tune the difficulty curve, and fix what is left.
