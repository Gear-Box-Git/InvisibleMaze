// Plays through the look of the game and leaves pictures in shots/. Run: node tools/tour.mjs
import { openGame } from './harness.mjs';

const g = await openGame({ garden: 'night-5' });
await g.step(1.1 + 1.5);
await g.shot('night-flash');
await g.skipLook();
await g.walk(9);
await g.page.keyboard.press('Space');
await g.step(0.5);
await g.shot('night-lantern');

await g.go('court-5');
await g.step(1.1 + 1.5);
await g.shot('day-flash');
await g.skipLook();
await g.walk(7);
await g.step(0.3);
await g.shot('day-gone');
const [wall] = await g.walls();
await g.page.evaluate((d) => window.maze.app.game.session.move(d), wall);
await g.step(0.22);
await g.shot('day-bump');
await g.step(1);
await g.walk();
await g.step(0.4);
await g.shot('day-door');
await g.step(2);
await g.shot('day-result');

await g.go();
await g.step(1.5);
await g.shot('title');
console.log(await g.state(), g.errors);
await g.close();
