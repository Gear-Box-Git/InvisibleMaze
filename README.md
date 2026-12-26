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
| Pause | Esc | Menu button |
| Menus | Arrow keys, Enter, Esc to go back | Tap |

## Check it

```
npm test         # rules and maze tests
npm run smoke    # plays two gardens and goes through the menus in a real browser
npm run tour     # saves pictures of each moment in shots/
node tools/print-mazes.mjs   # prints every maze with its route
```

`smoke` and `tour` need Playwright with Chromium.

The plan is in [docs/PLAN.md](docs/PLAN.md), the choices made in [docs/DECISIONS.md](docs/DECISIONS.md).
