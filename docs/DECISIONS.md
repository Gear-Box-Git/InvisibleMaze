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

## Mazes and difficulty
- Mazes are carved so that every tile can be reached, and then some dead ends are opened. Opening only removes walls, so every maze stays solvable. Tests check this over 400 random mazes and each campaign garden.
- Difficulty is mostly the number of turns to remember, more than the number of tiles. Each garden asks for a number of turns, rising from 2 to 10, and the route is never longer than 1.7 times the most direct one.
- The campaign starts at 3 x 3, smaller than the page's 20 tiles, so the first garden can be held in the head at once. Each chapter ends at the page's size: 20, 35, 48 and 63 tiles.

## Daily maze
- The garden depends only on the date in the player's own time zone, so it changes at local midnight and needs no server. Changing the generator, the random numbers or `WEEK` in `core/rules/daily.ts` changes everybody's maze; a snapshot test guards one date.
- The week goes from easy to hard: Monday 25 tiles by day, Tuesday 30, Wednesday rain, Thursday 42, Friday night with the moth, Saturday larger rain, Sunday the full 63 tiles at night.
- One attempt means no starting again. Bumps never end it, so everyone can still reach the door. Only the moth can: if it lands on you, the day is over with no stars.
- Leaving, reloading or a closed tab does not cost the attempt. You go on from the same tile with the same lights, and the part of the look you had is not shown again. Rain and the moth begin anew; older prints in a rain garden count as washed away.
- An attempt begun before midnight belongs to the day it began. Once left, it can't be picked up on the next day.
- Afterwards the daily opens on your finished walk. Daily stars are kept apart from the campaign's.
- Prints are drawn over the glass at the end, and glow at night, since they are what the picture is about. In rain gardens the picture shows the whole walk, washed-away prints included.
- The picture shows the walls, as the page asks, and so gives the maze away. The share panel says so and offers the result in words instead.
- Sharing uses the system's share sheet where there is one. Elsewhere the picture is saved as a file.
