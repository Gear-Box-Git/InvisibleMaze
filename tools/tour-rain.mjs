// Pictures of a rain garden: a shower coming, falling and gone, then the finish. Run: node tools/tour-rain.mjs [garden]
import { openGame } from './harness.mjs';

const garden = process.argv[2] ?? 'rain-5';
const g = await openGame({ garden });
const until = (what) => g.page.evaluate((what) => {
  const s = window.maze.app.game.session;
  for (let i = 0; i < 3000 && s.held !== what; i++) window.maze.step(1 / 60);
}, what);
await g.step(2.2);
await g.shot('rain-front');
await g.step(1.7);
await g.shot('rain-first');
await until(false);
await g.step(0.3);
await g.walk(9);
await g.shot('rain-dry');
await until(true);
await g.step(1.3);
await g.shot('rain-washing');
await g.step(1.2);
await g.shot('rain-full');
await until(false);
await g.step(0.6);
await g.shot('rain-washed');
await g.walk();
await g.step(3);
await g.shot('rain-result');
console.log(await g.state(), g.errors);
await g.close();
