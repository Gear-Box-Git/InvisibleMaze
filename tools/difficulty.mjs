// A made-up player walks every garden many times, to see whether each place gets harder evenly.
// The numbers mean nothing alone; compare gardens with each other. Run: node tools/difficulty.mjs
import { createServer } from 'vite';
import { loadGame } from './player.mjs';

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { CHAPTERS, judge } = await loadGame(server);
for (const c of CHAPTERS) {
  console.log(`\n${c.name.padEnd(14)} tiles steps turns walls  bumps  clean runs`);
  for (const g of c.gardens) {
    const j = judge(g);
    console.log(g.id.padEnd(14), ...[j.tiles, j.steps, j.turns, j.walls].map((n) => String(n).padStart(5)), j.bumps.toFixed(1).padStart(6), `${Math.round(j.clean * 100)}%`.padStart(6), '#'.repeat(Math.round(j.bumps * 6)));
  }
}
await server.close();
