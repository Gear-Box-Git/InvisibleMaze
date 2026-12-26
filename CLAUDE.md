# Invisible Maze

Read `docs/PLAN.md` before changing code: it has the layout, the hooks and who owns which files. Record choices in `docs/DECISIONS.md`.

- After a change: `npm run build`, `npm test`, `npm run smoke`, then look at pictures from `npm run tour` or your own script on `tools/harness.mjs`.
- Match the concept pictures: soft low-poly shapes, coral tiles, sand stone, teal sea; plum and navy at night.
- Rules go in `src/core` with a test. Nothing in `src/core` may use the DOM, Three.js or real time.
- Everything a feature adds must go away in its `dispose`.
