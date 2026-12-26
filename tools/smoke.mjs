// Plays in real time with real key presses, across two gardens and a reload. Run: node tools/smoke.mjs
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ width: 640, height: 360 });
const { page } = g;
// Reveal the app to the test without test mode, by keeping the real clock.
await page.evaluate(() => {
  const loop = () => { window.maze.step(1 / 60); requestAnimationFrame(loop); };
  loop();
});
const phase = (p) => page.waitForFunction((p) => window.maze.app.game.session.phase === p, p, { timeout: 60000 });
const KEY = { up: 'ArrowUp', right: 'KeyD', down: 'ArrowDown', left: 'KeyA' };

await page.keyboard.press('Enter'); // the Play button has focus
for (const id of ['first-1', 'first-2']) {
  await phase('walk');
  const dirs = await page.evaluate(() => {
    const s = window.maze.app.game.session;
    const p = s.maze.solve();
    return p.slice(1).map((c, i) => (c.x > p[i].x ? 'right' : c.x < p[i].x ? 'left' : c.y > p[i].y ? 'up' : 'down'));
  });
  assert.equal((await g.state()).id, id);
  for (const d of dirs) {
    await page.waitForFunction(() => !window.maze.app.game.session.motionKind);
    await page.keyboard.press(KEY[d]);
  }
  await phase('won');
  assert.equal((await g.state()).bumps, 0);
  const next = page.getByRole('button', { name: 'Next garden' });
  await next.waitFor({ timeout: 60000 });
  await page.keyboard.press('Enter');
}
await g.go();
assert.ok(await page.getByRole('button', { name: 'Continue: Stepping stones' }).isVisible());

// Hold a key against a wall: one bump only. R starts again.
await g.go('court-1');
await g.skipLook();
const [d] = await g.walls();
await page.keyboard.down(KEY[d]);
await g.step(2);
await page.keyboard.up(KEY[d]);
assert.equal((await g.state()).bumps, 1);
await page.keyboard.press('KeyR');
assert.equal((await g.state()).phase, 'ready');

// Opening many gardens must not pile up graphics memory.
const mem = () => page.evaluate(() => { window.maze.step(0.1); window.maze.draw(); return { ...window.maze.app.stage.renderer.info.memory }; });
const before = await mem();
await page.evaluate(() => { for (let i = 0; i < 6; i++) window.maze.app.play(window.maze.app.game.spec); });
const after = await mem();
assert.ok(after.geometries <= before.geometries + 2 && after.textures <= before.textures + 2, JSON.stringify({ before, after }));
assert.deepEqual(g.errors, []);
console.log('smoke test passed');
await g.close();
