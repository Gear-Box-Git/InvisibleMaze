# Invisible Maze

You see the walls for three seconds. Then they vanish, but they are still there, and you have to walk to the glowing door from memory.

## Run it

Needs Node 20.19 or newer.

```
npm install
npm run dev      # then open the address it prints
npm run build    # makes dist/, which runs from any static host
```

## Play

| | Keyboard | Touch |
|---|---|---|
| Walk | Arrow keys or WASD, hold to keep going | Swipe, hold to keep going, or tap towards a tile |
| Lantern | Space | Lantern button |
| Start again | R | Round arrow |
| Menu | Esc | Menu button |

## Check it

```
npm test         # rules and maze tests
npm run smoke    # plays two gardens in a real browser with key presses
npm run tour     # saves pictures of each moment in shots/
node tools/listen.mjs         # records the music and effects to shots/sound/
node tools/print-mazes.mjs   # prints every maze with its route
```

`smoke`, `tour` and `listen` need Playwright with Chromium.

The plan is in [docs/PLAN.md](docs/PLAN.md), the choices made in [docs/DECISIONS.md](docs/DECISIONS.md).
