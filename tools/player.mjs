// A made-up player with a limited memory, for tools/difficulty.mjs and tools/seeds.mjs.
// They spot the walls along the way, keep some of them in mind, and learn from each bump.
const PER_SECOND = 2.2;
/** Wall stretches kept in mind at most. */
const LIMIT = 9;

export async function loadGame(server) {
  const load = (p) => server.ssrLoadModule(p);
  const [{ CHAPTERS, GARDENS }, { generateMaze, countTurns }, { Ground }, { Rng }, { DIRS, moved }] = await Promise.all(
    ['/src/content/gardens.ts', '/src/core/maze.ts', '/src/core/ground.ts', '/src/core/rng.ts', '/src/core/grid.ts'].map(load));

  /** Mean bumps and share of clean runs over many trips. */
  function judge(spec, trips = 400) {
    const ground = new Ground(generateMaze(spec), spec);
    const rng = new Rng(1);
    const all = Array.from({ length: trips }, () => trip(ground, spec, rng));
    const over = ground.trace(ground.solve());
    return {
      ground,
      tiles: spec.width * spec.height,
      steps: over.length - 1,
      turns: countTurns(over),
      walls: ground.maze.runs().length,
      bumps: all.reduce((a, b) => a + b, 0) / trips,
      clean: all.filter((b) => !b).length / trips,
    };
  }

  function trip(ground, spec, rng) {
    const { maze } = ground;
    const key = (r) => `${r.axis}${r.at}:${r.from}`;
    const near = new Map();
    ground.trace(ground.solve()).forEach((c, i) => DIRS.forEach((d) => {
      const r = maze.runAt(c, d);
      if (r && !near.has(key(r))) near.set(key(r), i);
    }));
    // A shower, the cat and the fireflies are about as good as a three second flash, and can be seen again.
    const keep = Math.min(LIMIT, PER_SECOND * (spec.flash || 3)) * rng.range(0.75, 1.25);
    const known = new Set([...near.keys()].filter((_, i) => rng.next() < (i < keep ? 0.93 : 0.25)));
    // The garden as the player believes it to be.
    const belief = maze.copy();
    const recall = () => {
      for (let y = 0; y < maze.height; y++) for (let x = 0; x < maze.width; x++) for (const d of ['right', 'up']) {
        const r = maze.runAt({ x, y }, d);
        if (r) belief.setWall({ x, y }, d, known.has(key(r)));
      }
    };
    recall();
    const mind = Object.create(ground, { maze: { value: belief } });
    let s = { cell: maze.start, phase: 0, rung: 0 };
    ground.reset();
    let bumps = 0;
    for (let n = 0; n < 500 && !ground.isEnd(s); n++) {
      mind.phase = s.phase;
      mind.rung = s.rung;
      const [dir] = mind.solve(s.cell) ?? ground.solve(s.cell);
      const wall = maze.runAt(s.cell, dir);
      if (wall) {
        bumps++;
        known.add(key(wall));
        recall();
      } else {
        ground.leave(s.cell);
        s = ground.press(s, dir) ?? s;
        // Cut off by sunken pads: that costs about as much as a bump, and the garden starts again.
        if (ground.sunk.size && !ground.solve(s.cell)) {
          bumps++;
          ground.reset();
          s = { cell: maze.start, phase: 0, rung: 0 };
        }
      }
      ground.phase = s.phase;
      ground.rung = s.rung;
      // A bell shows the walls around it.
      ground.bells.forEach((b) => {
        if (b.x === s.cell.x && b.y === s.cell.y) {
          for (const c of [b, ...DIRS.map((d) => moved(b, d))]) if (maze.inside(c)) for (const d of DIRS) { const r = maze.runAt(c, d); if (r) known.add(key(r)); }
          recall();
        }
      });
    }
    ground.reset();
    return bumps;
  }

  return { CHAPTERS, GARDENS, judge };
}
