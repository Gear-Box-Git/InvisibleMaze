// The moth scaring the walker away, frame by frame. Run: node tools/tour-scare.mjs [garden] [steps] [phone]
import { openGame } from './harness.mjs';

const [id = 'night-5', steps = '8', phone] = process.argv.slice(2);
const g = await openGame({ garden: id, ...(phone ? { width: 390, height: 844, touch: true } : { width: 960, height: 540 }) });
await g.skipLook();
await g.walk(Number(steps));
await g.page.evaluate(() => {
  const s = window.maze.app.game.session;
  s.raiseLantern();
  for (let i = 0; i < 900 && s.phase === 'walk'; i++) window.maze.step(1 / 60);
});
const every = 0.15;
for (let i = 0; i < 32; i++) {
  await g.step(every);
  await g.shot(`scare-${String(i).padStart(2, '0')}`);
}
console.log(await g.state(), g.errors);
await g.close();
