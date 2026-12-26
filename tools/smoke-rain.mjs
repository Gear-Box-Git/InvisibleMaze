// Plays the rain gardens with real key presses and checks what the showers do. Run: node tools/smoke-rain.mjs
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ garden: 'rain-1' });
const { page } = g;
const session = (f) => page.evaluate(`(${f})(window.maze.app.game.session, window.maze.app.game)`);
const until = (held) => page.evaluate((held) => {
  const s = window.maze.app.game.session;
  let t = 0;
  for (; t < 60 && s.held !== held; t += 1 / 60) window.maze.step(1 / 60);
  return t;
}, held);
const prints = () => session('(s, g) => { const a = g.view.footprints.mesh; return Array.from(a.geometry.attributes.aAlpha.array).filter((v) => v > 0.02).length; }');
const KEY = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft' };
const wayOn = () => session("(s) => { const [a, b] = s.maze.solve(s.cell); return b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'up' : 'down'; }");

// Before and during the first shower the walker stays, and it costs nothing.
await g.step(1.3);
await page.keyboard.press(KEY[await wayOn()]);
await g.step(1.5);
assert.deepEqual((await g.state()).cell, { x: 0, y: 0 });
assert.equal((await g.state()).bumps, 0);
await until(false);

// Dry: walk. Prints appear.
for (let i = 0; i < 4; i++) {
  await page.keyboard.press(KEY[await wayOn()]);
  await g.step(0.3);
}
assert.equal((await g.state()).steps, 4);
assert.ok((await prints()) > 8);

// The next shower finds a waiting walker sooner, says why it waits, and takes the prints.
assert.ok((await until(true)) < 8);
await page.keyboard.press(KEY[await wayOn()]);
await g.step(0.1);
assert.match(await page.locator('.hint').textContent(), /Wait here/);
await page.keyboard.press('Space');
await g.step(0.4);
assert.equal((await g.state()).lights, 2);
await g.shot('rain-lantern');
await until(false);
assert.equal(await prints(), 0);
assert.equal((await g.state()).steps, 4);

// Starting again in the middle of a shower begins with a fresh first shower.
await until(true);
await g.step(1);
await page.keyboard.press('KeyR');
await g.step(0.5);
assert.equal(await session('(s) => s.held'), true);
await g.shot('rain-restart');
await until(false);

// Hold a key through the end of a shower: the walk goes on by itself.
await until(true);
await page.keyboard.down(KEY[await wayOn()]);
await until(false);
await g.step(0.4);
await page.keyboard.up(KEY[await wayOn()]);
assert.ok((await g.state()).steps >= 1);

// Every rain garden can be finished cleanly, and the rain ends with it.
for (let i = 1; i <= 5; i++) {
  await g.go(`rain-${i}`);
  await g.skipLook();
  await g.walk();
  await g.step(1);
  const s = await g.state();
  assert.deepEqual([s.phase, s.bumps], ['won', 0], s.id);
}

// Coming and going must not pile up graphics memory.
const mem = () => page.evaluate(() => { window.maze.step(3); window.maze.draw(); return { ...window.maze.app.stage.renderer.info.memory }; });
await g.go('rain-5');
const before = await mem();
await page.evaluate(() => { for (let i = 0; i < 6; i++) { window.maze.app.play(window.maze.app.game.spec); window.maze.step(3); window.maze.draw(); } });
const after = await mem();
assert.ok(after.geometries <= before.geometries + 2 && after.textures <= before.textures + 2, JSON.stringify({ before, after }));
assert.deepEqual(g.errors, []);
await g.close();

const p = await openGame({ garden: 'rain-5', width: 390, height: 844, touch: true });
await p.step(4);
await p.shot('rain-phone');
assert.deepEqual(p.errors, []);
await p.close();
console.log('rain smoke test passed');
