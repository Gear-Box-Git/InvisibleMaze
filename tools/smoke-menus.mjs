// Goes through every menu by keyboard and mouse. Run: node tools/smoke-menus.mjs
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ width: 960, height: 540 });
const { page } = g;
page.setDefaultTimeout(8000);
const won = { door: true, noBump: true, noLantern: true };
await page.evaluate((s) => localStorage.setItem('invisible-maze/progress', JSON.stringify(s)), { version: 1, last: 'first-3', stars: { 'first-1': won, 'first-2': won } });
await g.go();

// Garden map: closed gardens say how to get in, open ones start.
await page.keyboard.press('ArrowDown');
assert.doesNotMatch(await page.evaluate(() => document.activeElement.textContent), /^Continue/);
// Which button is below depends on how many other ways to play there are.
await page.getByRole('button', { name: 'World map' }).focus();
await page.keyboard.press('Enter');
const isle = (name) => page.getByRole('button', { name });
// World map: closed places say how to get in, open ones lead to their own garden map. Esc goes up one level.
await isle('Rain garden, closed').click({ force: true });
assert.match(await page.locator('.map header p').textContent(), /Finish 2 gardens in Courtyard/);
await isle('Courtyard, 0 of 5 gardens').click();
await isle('Switchback, closed').click({ force: true });
assert.match(await page.locator('.map header p').first().textContent(), /Finish “Lantern lesson”.*open/);
await page.keyboard.press('Escape');
await isle('First steps, 2 of 4 gardens').click();
await isle('Two corners, 3 of 3 stars').waitFor();
await isle('Little square, 0 of 3 stars').click();
assert.equal((await g.state()).id, 'first-4');

// Pause during the look: time stands still, the walls are hidden, and keys do not reach the walker.
await g.step(2);
await page.keyboard.press('Escape');
const left = () => page.evaluate(() => { const { session, view } = window.maze.app.game; return [session.phase, session.lookLeft, view.walls.root.visible]; });
const held = await left();
assert.deepEqual([held[0], held[2]], ['look', false]);
await g.step(5);
assert.deepEqual(await left(), held);
await page.keyboard.press('Escape');
assert.equal((await left())[2], true);
await g.skipLook();
await page.keyboard.press('Escape');
await page.keyboard.press('KeyD');
await page.keyboard.press('KeyW');
await page.keyboard.press('Space'); // presses Carry on, not the lantern
await g.step(1);
assert.deepEqual([(await g.state()).steps, await page.locator('.panel').count()], [0, 0]);

// Settings from the pause panel come back to it, and are kept.
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Settings' }).click();
assert.equal(await page.getByRole('button', { name: 'Erase my stars' }).count(), 0);
await page.getByRole('slider', { name: 'Music' }).focus();
await page.keyboard.press('Home');
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Garden map' }).click();
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Settings' }).click();
assert.equal(await page.getByRole('slider', { name: 'Music' }).inputValue(), '0');
await page.getByRole('button', { name: 'Erase my stars' }).click();
await page.getByRole('button', { name: 'Erase', exact: true }).click();
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Play', exact: true }).waitFor();

// Every page of the guide plays through, twice over.
await page.getByRole('button', { name: 'How it works' }).click();
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => window.maze.step(30));
  await page.getByRole('button', { name: i < 7 ? 'Next' : 'Done' }).click();
}
await page.getByRole('button', { name: 'Play', exact: true }).waitFor();

// A garden outside the campaign: one attempt, a clock that runs through pauses, and leaving is told once.
const own = await page.evaluate(() => {
  const { app, step } = window.maze;
  const log = { ticks: 0, left: 0, spec: { ...app.game.spec, id: 'own' } };
  app.playOwn(log.spec, { finished() {}, leave: () => log.left++, tick: () => log.ticks++, canRestart: false, input: false });
  step(6);
  app.game.restart();
  app.pause();
  const before = log.ticks;
  step(1);
  const ran = log.ticks > before;
  app.title();
  app.gardenMap();
  return { ran, left: log.left, restart: app.progress.last === 'own' };
});
assert.deepEqual(own, { ran: true, left: 1, restart: false });

// Going back and forth must not pile up graphics memory.
const maps = await page.evaluate(() => {
  const { app, step, draw } = window.maze;
  const n = [];
  for (let i = 0; i < 6; i++) { app.gardenMap(); step(0.1); draw(); app.worldMap(); step(0.1); draw(); n.push(app.stage.renderer.info.memory.geometries); app.title(); }
  return n;
});
assert.ok(maps.at(-1) <= maps[0] + 2, String(maps));
assert.deepEqual(g.errors, []);
console.log('menu test passed');
await g.close();
