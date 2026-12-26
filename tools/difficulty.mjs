// A made-up player walks every garden many times, to see whether the campaign gets harder evenly.
// The player spots the walls along the route, keeps some of them in mind, and learns from each bump.
// The numbers mean nothing alone; compare gardens with each other. Run: node tools/difficulty.mjs
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { GARDENS } = await server.ssrLoadModule('/src/content/gardens.ts');
const { generateMaze, countTurns } = await server.ssrLoadModule('/src/core/maze.ts');
const { Rng } = await server.ssrLoadModule('/src/core/rng.ts');
const { DIRS, moved } = await server.ssrLoadModule('/src/core/grid.ts');

const TRIPS = 400;
/** Wall stretches kept in mind per second of looking, up to a limit. */
const PER_SECOND = 2.2;
const LIMIT = 9;

function trip(maze, spec, rng) {
  const key = (r) => `${r.axis}${r.at}:${r.from}`;
  const path = maze.solve();
  const near = new Map();
  path.forEach((c, i) => DIRS.forEach((d) => {
    const r = maze.runAt(c, d);
    if (r && !near.has(key(r))) near.set(key(r), i);
  }));
  // A shower is about as good as a three second flash, and can be seen again.
  const keep = Math.min(LIMIT, PER_SECOND * (spec.flash || 3)) * rng.range(0.75, 1.25);
  const known = new Set([...near.keys()].filter((_, i) => rng.next() < (i < keep ? 0.93 : 0.25)));
  let at = maze.start;
  let bumps = 0;
  for (let n = 0; n < 500 && (at.x !== maze.goal.x || at.y !== maze.goal.y); n++) {
    // Shortest route through what the player believes.
    const prev = new Map([[maze.index(at), null]]);
    const queue = [at];
    for (const c of queue) for (const d of DIRS) {
      const o = moved(c, d);
      const r = maze.runAt(c, d);
      if (!maze.inside(o) || prev.has(maze.index(o)) || (r && known.has(key(r)))) continue;
      prev.set(maze.index(o), { c, d });
      queue.push(o);
    }
    let step = prev.get(maze.index(maze.goal));
    while (step && maze.index(step.c) !== maze.index(at)) step = prev.get(maze.index(step.c));
    const r = maze.runAt(at, step.d);
    if (r) {
      bumps++;
      known.add(key(r));
    } else at = moved(at, step.d);
  }
  return bumps;
}

console.log('garden    tiles steps turns walls  bumps  clean runs');
for (const g of GARDENS) {
  const maze = generateMaze(g);
  const rng = new Rng(1);
  const all = Array.from({ length: TRIPS }, () => trip(maze, g, rng));
  const path = maze.solve();
  const mean = all.reduce((a, b) => a + b, 0) / TRIPS;
  const clean = all.filter((b) => !b).length / TRIPS;
  console.log(g.id.padEnd(9), String(g.width * g.height).padStart(5), String(path.length - 1).padStart(5), String(countTurns(path)).padStart(5), String(maze.runs().length).padStart(5), mean.toFixed(1).padStart(6), `${Math.round(clean * 100)}%`.padStart(6), '#'.repeat(Math.round(mean * 6)));
}
await server.close();
