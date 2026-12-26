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

## Lookout mode
- Always at night, as in the picture, with no moth, no opening flash and no lantern: the lookout's lamp is the only light. Bumps still ring on both screens.
- The walker's screen shows the friend on the tower but never the lamp's light or where it points. Otherwise the lookout could lead with the lamp and nobody would need to talk.
- Both screens use the same camera, so "left" means the same to both.
- The circle is 1.8 tiles in radius in the first garden and 2.6 in the biggest, so it never shows a whole garden. The lamp has a little weight.
- Six sizes, from 4 x 4 to 9 x 7 tiles, then the biggest again with new mazes. Every garden is new. Progress is not saved, since each pair starts together.
- Stars: reached the door, never bumped, never stood on a tile twice. The third replaces the lantern star and rewards clear directions.
- After a garden either player can go on, swap places or play it again.
- If a screen drops out, the other waits with the code showing, and the same garden begins again when they are back. A third screen is turned away.
- "Two people in one room" also works on one screen: the walker shuts their eyes. On touch screens the walker gets a pad where one swipe is always one tile, and the phone buzzes on a bump where it can.
- Five-letter codes without vowels: easy to say, no accidental words.
- Screens find each other through PeerJS's free public server, then talk directly (WebRTC). No server of ours is needed, so the game stays a plain static site. The two players' devices learn each other's network address, as in any direct call. The server can be swapped at build time.
- No built-in voice: people already have a call or are in the same room.
- On upright phones the tower stands behind the garden, not beside it, so the tiles stay large.
