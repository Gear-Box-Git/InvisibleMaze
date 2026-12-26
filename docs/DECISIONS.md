# Decisions

Concept page: https://claude.ai/artifact/9kaHaNXU4kit1tdqaEVfae. Where it leaves something open, the choice is here. Add yours under the matching heading.

## Technology
- Three.js, TypeScript and Vite. The pictures are 3D renders with one fixed camera, so real 3D matches them best, and a web page runs on phones and big screens alike.
- No image, model or sound files. Everything is built in code, so it loads fast and every colour can be tuned.

## Look
- The camera was solved from the corner points in the concept picture: 20.8 degrees to the left, 36.2 degrees down, a 24.7 degree lens. It never moves during play, because a moving view would spoil what you memorised. A bump gives only a tiny knock.
- On upright phones the camera looks down more steeply (48 degrees), so tiles are taller and easier to tap.
- Theme colours were sampled from the pictures. Day, rain and night palettes are in `src/render/themes.ts`.

## Rules
- Tiles are walked one at a time. A press is one tile; holding for 0.3 s keeps going. One input is remembered during a step.
- Only hidden walls count as bumps. The visible stone border is free to touch.
- A bump rings the whole straight stretch of wall out to about two tiles, at full strength for half a second, then fades.
- Reaching the last tile is enough. The walker goes through the door alone.
- When you finish, the walls come back with your footprints over them, in every garden and not just the daily maze.
- The lantern lights a fixed spot, where it was raised, about two tiles around, for one second. You may walk on while it glows.
- Starting again gives the same maze, a new look, a full lantern and a clean run.
- A star once earned is kept, so the three can be collected over several tries.

## Menus and progress
- The garden map is made of the same shapes as the gardens: small islands joined by stepping stones, one chapter at a time, in that chapter's colours. The walker stands on the garden to go on with. Closed gardens are bare stone, with no tiles and no door.
- Finishing a garden opens the next two. One hard garden can be left for later, and there is always an open garden to play. The first garden of a chapter follows the same rule, so chapters open by themselves.
- "Continue" goes to the garden played last if it is unfinished, then the next unfinished one, then any that were skipped.
- Pausing hides and blurs the garden, so it can't be used to study the walls. The look carries on where it stopped. The game also pauses when its tab is hidden, in campaign gardens only.
- How it works shows real gardens being played by script, so it always matches the game, rain and moth included.
- Stars and settings are saved in the browser, under separate names. Saving adds to what another tab has saved. A damaged save counts as empty instead of stopping the game.
- Erasing stars asks first, and is offered from the title screen only. It leaves the daily maze's own save alone.
- Menus work by arrow keys, Enter and Esc as well as touch and mouse.

## Mazes and difficulty
- Mazes are carved so that every tile can be reached, and then some dead ends are opened. Opening only removes walls, so every maze stays solvable. Tests check this over 400 random mazes and each campaign garden.
- Difficulty is mostly the number of turns to remember, more than the number of tiles. Each garden asks for a number of turns, rising from 2 to 10, and the route is never longer than 1.7 times the most direct one.
- The campaign starts at 3 x 3, smaller than the page's 20 tiles, so the first garden can be held in the head at once. Each chapter ends at the page's size: 20, 35, 48 and 63 tiles.
