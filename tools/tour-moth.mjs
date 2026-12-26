// The moth from asleep to caught, in pictures. Run: node tools/tour-moth.mjs [garden]
import { openGame } from './harness.mjs';

const id = process.argv[2] ?? 'night-5';
const g = await openGame({ garden: id });
await g.step(2.4);
await g.shot('moth-look');
await g.skipLook();
await g.shot('moth-asleep');
await g.walk(5);
await g.page.keyboard.press('Space');
for (const [name, s] of [['waking', 0.55], ['flying', 0.45], ['near', 0.6]]) {
  await g.step(s);
  await g.shot(`moth-${name}`);
}
await g.page.evaluate(() => {
  for (let i = 0; i < 600 && window.maze.app.game.session.phase === 'walk'; i++) window.maze.step(1 / 60);
});
console.log('stayed:', (await g.state()).phase);
await g.step(0.7);
await g.shot('moth-caught');
await g.step(1.3);
await g.shot('moth-home');

await g.skipLook();
await g.walk(5);
await g.page.keyboard.press('Space');
await g.step(1);
await g.walk(3);
await g.step(1.8);
await g.shot('moth-missed');
await g.step(4);
await g.shot('moth-asleep-again');
await g.walk();
await g.step(0.5);
await g.shot('moth-door');
console.log('left:', await g.state(), g.errors);
await g.close();
