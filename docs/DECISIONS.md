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

## Music and sound
- All sound is made in code, like everything else. The music is written as notes in `src/audio/score.ts` and played live, with small changes each time round.
- Three pieces share one tune, the rising "door motif" (A D E F#), which also plays when you reach the door. Day is warm (D major), rain wistful (B minor, a slow waltz), night sparse and dark (D minor, over a low drone). This follows the page: calm by day, tense at night.
- One garden can take minutes, so every piece leaves stretches without a tune. The music does not restart between gardens of the same kind.
- While the walls are up the music steps back and the glass hums, so that memorising has the stage. One soft tick for each second left.
- A bump rings the wall like a glass: long walls ring lower. It tells you something, as the page asks of a mistake.
- After a light in a moth garden there is a heartbeat and trembling strings for 3.6 seconds, about one flight. The moth's own wing beats come from its feature.
- The door hums softly within four tiles.
- Two volumes: music (0.7 at first), and everything else (0.8). Sea, wind, birds and crickets belong to the second.
- A hidden tab goes silent. Showers are heard through the rain feature; the ambience only has wind, sea and far thunder.
