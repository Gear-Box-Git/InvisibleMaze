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
- `session.save()` and `session.resume(saved)`: put an attempt away and pick it up again
- `spec.oneAttempt`, `session.over`: no starting again; being caught ends the garden
- `stage.photograph(w, h)`: the scene as a canvas in any size
- `new Walker('#2f8fd8')`: a walker in another coat

A new way to play is one entry in `src/app/modes.ts`; the title screen lists it, and `?mode=<id>` opens it directly.

### Seeing what you made
`tools/harness.mjs` opens the game with the clock stopped, steps it, plays it and takes pictures. `?garden=night-3` opens one garden directly.

## Done
- Look, walk, bump, footprints, door, result with three stars
- Lantern
- Day, rain and night palettes
- Keyboard, swipe and tap
- First steps and Courtyard chapters; Rain and Night have their mazes but not their feature
- Daily maze: one garden per date, one attempt that survives a reload, share picture (`src/daily/`, `core/rules/daily.ts`; `node tools/daily.mjs` plays it and takes pictures)
- Basic title, result, sound and saved stars

## Still to build, side by side

Each piece owns the files named. Outside them, keep changes small.

| Piece | Builds | Owns |
|---|---|---|
| A. Rain | Showers that pass over, drops splashing on wall tops, floor rings, prints washing away, rain sound | `features/rain.ts`, `core/rules/rain.ts`, `content/chapters/rain.ts` |
| B. Moth | Sleeping moth, flight to the light, landing on the walker, night tuning | `features/moth.ts`, `render/moth.ts`, `core/rules/moth.ts`, `content/chapters/night.ts` |
| C. Lookout | Tower, blue walker, lamp beam, two screens (join by code or link), one-room play | `features/lookout.ts`, `src/lookout/`, one line in `app/modes.ts` |
| D. Menus and progress | Garden map with stars, chapter unlocking, pause, settings, how to play | `ui/screens/`, `ui/style.css`, `app/app.ts`, `app/progress.ts` |
| F. Sound | Music and ambience for day, rain and night, richer effects, volume control | `src/audio/` |

C and E bring their own style file so that `style.css` stays with D. Shared files (`features/index.ts`, `app/modes.ts`) get one line each.

Last, after all six are in: play the whole campaign from a fresh save, tune the difficulty curve, and fix what is left.
