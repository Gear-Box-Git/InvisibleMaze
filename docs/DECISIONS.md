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
- Each garden's maze is a hand-picked seed. `tools/difficulty.mjs` sends a made-up player with a limited memory through every garden hundreds of times; seeds were chosen so its bumps rise evenly within a chapter and drop a little when a new chapter teaches something new. The first draft had jumps, such as the second night garden being harder than the third.
- Mazes are carved so that every tile can be reached, and then some dead ends are opened. Opening only removes walls, so every maze stays solvable. Tests check this over 400 random mazes and each campaign garden.
- Difficulty is mostly the number of turns to remember, more than the number of tiles. Each garden asks for a number of turns, rising from 2 to 10, and the route is never longer than 1.7 times the most direct one.
- The campaign starts at 3 x 3, smaller than the page's 20 tiles, so the first garden can be held in the head at once. Each chapter ends at the page's size: 20, 35, 48 and 63 tiles.

## Rain gardens
- The walker waits while it rains. The page says to read the shower and "move when it stops"; if you could walk while the splashes show the walls, there would be nothing to remember. Trying to walk costs nothing. The lantern still works in the rain.
- The first shower comes at once, since it stands in for the flash. It can be seen crossing the sea before it lands.
- Dry spells last about 9 to 12 seconds of walking. Standing still makes the next shower come twice as fast, so waiting for another look is never long, and there is no limit to how many you get.
- Each shower crosses from a different side than the last. Early showers cover the whole garden for 4 seconds; later ones are quicker bands that show one part at a time.
- Water also splashes, more faintly, at the foot of each wall. The line along the top alone looks shifted by about half a tile, which made it hard to tell which edge a wall stands on.
- Prints wash away where the rain falls and are gone after a full shower. At the finish only the prints since the last shower lie under the walls.
- The rain palette has a weaker sun than before, for the soft shadows in the picture.
- Rules are in `core/rules/rain.ts`. The shader in `render/rain.ts` repeats the formula of `Showers.level`; change both together.

## Night gardens and the moth
- The moth sleeps on a tile chosen from the garden's seed: well away from the start and the door, off the shortest route, and away from the border where there is room. It is seen from the first moment, so you can plan around it.
- It wakes only for the lantern. It lifts off, flies in a straight line over the walls to the exact spot where the light was, comes down, and stays there. So the next light nearby gives you less time than the first.
- Leaving the lit tile is enough. It catches you within 0.95 tiles of the light, measured when it lands and at no other moment. A wider reach was tried and dropped, because it caught players who had walked round a wall and were three steps away.
- Even when the moth already sits on your tile, or is in the air right above it, there are 1.6 seconds: the full second of light, a step, and a moment to spare. Tests check this for every tile of every night garden.
- A new light in mid-flight turns it round, so a light can also lead it away.
- A sleeping moth is harmless. Walk under it and it lifts up and settles again behind you. If it blocked the way, a light raised in a corridor could make a garden unsolvable.
- A warm ring on the tiles closes in on the spot and is smallest at the moment of landing, so a catch never comes as a surprise.
- When it lands on you it scares you out of the garden: the camera comes close, the walker jumps with arms up and eyes wide while the moth rears up behind it, then runs back over its own footprints and out over the border. Then it hops back in and the garden starts again with the same maze. This takes 2 to 3.5 seconds; R skips it.
- The walker runs back only over tiles it has already walked, so the run never gives away anything new about the maze.
- The camera moves here, and only here, because the attempt is over and there is nothing left to remember.
- How it works shows both: getting away from the moth, and being scared off.
- It speeds up from 2.4 to 3.6 tiles per second over the five gardens (`mothSpeed` in the garden's data).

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

## Windows program
- Electron, so everyone gets the same browser engine the game is tested in. The price is size: over 100 MB.
- It lives in `desktop/` with its own `package.json`, so playing and building the web game does not download it.
- The game is served inside the program from `app://game`, a real origin. Opened as plain files, browsers block its modules.
- Opening it again adds a window to the running program, because only windows of one program can find each other offline.
- Checked by playing the packaged game in Electron on Linux. Under Wine 9 both files start, but Wine cannot open any Electron window, even an empty one.
- A program has no address to send, so lookout mode offers the code instead of a link.

## Android app
- A small app of our own around Android's built-in browser engine (WebView), without a framework. The game is the same one, so every feature comes along, and the file is under 1 MB.
- The engine updates itself through the app store. One older than version 111 can't run the game, so the app says so and offers the update. Android 8 is the oldest version supported.
- The game is served at `appassets.androidplatform.net`, which Google keeps free for this. Changing that address would lose everybody's stars.
- Back is the game's Esc. On the title it leaves the app. The daily maze's and lookout's panels now listen to Esc too.
- The screen stays on for five minutes after a touch, since the game asks people to stand still and think.
- Text keeps the game's own size whatever the tablet's setting, because the map's labels are laid out for it.
- WebView has no share sheet or downloads, so the app offers both through `Bridge.java`. Before Android 10 saving would need a permission, so only sharing is offered there.
- Like the Windows program it has no address to send, so lookout mode offers the code. All versions can play with each other.
- On touch screens from about 7 inches the buttons and panels are larger. This also applies in a tablet's browser.
- Slow devices get fewer pixels, everywhere and not just on Android: see `render/sharpness.ts`.
- With a shared upright screen the garden now sits higher, since the walker's pad covered the first tiles.
- Tested in parts, since no emulator without hardware support can run WebView (it stops even on an empty page, on Android 14 and 16). The app's Android code ran on an emulated Android 16: serving the files, saving a picture, opening the share sheet. The files from the finished APK were played by touch in Chromium at the app's address. The two together have not been seen on a real tablet yet.

## World map and new places
- Two maps: the world map shows 13 places, and each place has its own map of 4 to 6 gardens. The title and the maps only ever count the place you are in, never all 65 gardens.
- Finishing two gardens of a place opens the places after it. Several are open at once, so being stuck on one garden never stops the game. Within a place two unfinished gardens are open at a time.
- The Far island comes last and mixes the tricks two by two. It opens after two gardens in every other place.
- The 19 first gardens kept their ids and mazes, so old stars count. A test checks that nothing that was open before is closed now.
- Every new place has one trick, shown by its first garden and told in one line. All of them say something about the walls or change what a remembered wall means, so it stays a memory game:
  - Bell garden: the door sleeps until every bell is rung. A bell shows the walls near it.
  - Windy garden: a gust pushes you one tile unless a wall is behind you. Leaves pile up against walls. A push never counts as a bump.
  - Cat walk: no look at all. A cat walks along the tops of the walls and leaves paw prints.
  - Frost garden: you slide until a wall or a dry tile stops you. Sliding into a wall is no bump.
  - Firefly wood: fireflies light the walls around them. Touch one and it comes along for a while.
  - Moon pools: two pools of one colour are joined.
  - Lily pond: a pad sinks when you leave it. If no way is left you get wet and start again.
  - Turning gates: a turning stone opens the gates of one colour and shuts the other.
- Pads never share a garden with ice, gates or bells, so it is always quick to tell whether a way is left.
- Every garden's difficulty was set with a pretend player that forgets some walls (`tools/seeds.mjs`). Real people have not measured it yet.
- The daily maze and lookout mode are unchanged and keep the old rules, so `VERSION` in `link.ts` stays.

## Builds on GitHub
- GitHub Actions builds everything, so nobody needs the build tools on their own computer. The repository is public, so its standard machines are free.
- The Windows files are opened and played on real Windows after every build (`tools/check-windows.mjs`). The Android app is only built and its signature checked.
- The Android key is only given to builds of the main branch, tags and builds started by hand. Pull requests get a test key.
- A version tag, or a build started by hand with the release box ticked, makes a draft release. Publishing stays a person's decision.
- Actions from others are pinned to exact commits, since one of the jobs handles the key.
