// Prints every campaign maze with its shortest route. Run: node tools/print-mazes.mjs
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { GARDENS } = await server.ssrLoadModule('/src/content/gardens.ts');
const { generateMaze, countTurns } = await server.ssrLoadModule('/src/core/maze.ts');
for (const g of GARDENS) {
  const m = generateMaze(g);
  const path = m.solve();
  const on = new Set(path.map((c) => m.index(c)));
  console.log(`\n${g.id}  ${g.width}x${g.height}  route ${path.length - 1} steps, ${countTurns(path)} turns`);
  for (let y = m.height - 1; y >= 0; y--) {
    let top = '';
    let mid = '|';
    for (let x = 0; x < m.width; x++) {
      const c = { x, y };
      top += '+' + (m.blocked(c, 'up') ? '--' : '  ');
      mid += (on.has(m.index(c)) ? '()' : '  ') + (m.blocked(c, 'right') ? '|' : ' ');
    }
    console.log(top + '+\n' + mid);
  }
  console.log('+--'.repeat(m.width) + '+');
}
await server.close();
