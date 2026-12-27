// Finds the seed whose garden is about as hard as wanted, for the made-up player in player.mjs.
// Run: node tools/seeds.mjs bells-1=0.3 bells-2=0.6 ...   Writes the seeds into src/content/chapters.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { loadGame } from './player.mjs';

const TRIES = 260;
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { GARDENS, judge } = await loadGame(server);
const { generateMaze, countTurns } = await server.ssrLoadModule('/src/core/maze.ts');
const dir = 'src/content/chapters/';
for (const arg of process.argv.slice(2)) {
  const [id, want] = arg.split('=');
  const spec = GARDENS.find((g) => g.id === id);
  let best = null;
  for (let i = 1; i <= TRIES; i++) {
    const g = { ...spec, seed: `${id}/${i}` };
    if (Math.abs(countTurns(generateMaze(g).solve()) - g.turns) > 0) continue;
    const j = judge(g, 60);
    const { ground } = j;
    const over = ground.trace(ground.solve());
    const slid = over.filter((c) => ground.isIce(c)).length;
    const afloat = over.filter((c) => ground.pads.has(ground.maze.index(c))).length;
    if (ground.bells.length !== (g.bells ?? 0) || ground.pools.length !== (g.pools ?? 0) || ground.gates.length !== (g.gates ?? 0)) continue;
    if ((g.ice && slid < 3) || (g.pads && afloat < 3)) continue;
    // Prefer some detour for bells and gates, but no tour of the whole garden.
    const jobs = (g.bells ?? 0) + (g.pools ?? 0) + (g.gates ?? 0);
    const long = Math.max(0, j.steps / ((g.width + g.height) * (1.7 + 0.4 * jobs)) - 1);
    const off = Math.abs(j.bumps - want) + long * 3;
    if (!best || off < best.off) best = { off, i, ...judge(g), afloat, slid };
    if (best.off < 0.03) break;
  }
  if (!best) {
    console.log(id, 'nothing fits');
    continue;
  }
  console.log(id.padEnd(13), `seed ${best.i}`.padEnd(10), `wanted ${want} got ${best.bumps.toFixed(2)}, ${best.steps} steps, ${best.turns} turns`);
  for (const f of readdirSync(dir)) {
    const text = readFileSync(dir + f, 'utf8');
    const next = text.replace(new RegExp(`(id: '${id}',.*?seed: ')[^']*`), `$1${id}/${best.i}`);
    if (next !== text) writeFileSync(dir + f, next);
  }
}
await server.close();
