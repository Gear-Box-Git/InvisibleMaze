// Plays the two-player lookout mode on two screens, by link, by code and on one shared screen.
// Uses its own meeting server, so nothing leaves this computer. Run: node tools/lookout.mjs [devices|windows|shared]
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { PeerServer } from 'peer';

const port = await new Promise((done) => {
  const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => done(port)); });
});
let http;
PeerServer({ port, host: '127.0.0.1', path: '/meet' }, (s) => (http = s));
process.env.VITE_LOOKOUT_SERVER = `http://127.0.0.1:${port}/meet`;
const { openGame } = await import('./harness.mjs');
const g = await openGame();
let a = g.page;
const browser = a.context().browser();
const part = process.argv[2];
const errors = g.errors;
/** Another screen: a separate device, or a second window beside `beside`. */
const screen = async (query = '', { beside, ...opts } = {}) => {
  const context = beside?.context() ?? (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts }));
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${g.url}?test${query}`);
  await page.waitForFunction(() => window.maze);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const step = (page, s) => page.evaluate((s) => window.maze.step(s), s);
const both = (b, s) => Promise.all([step(a, s), step(b, s)]);
const shot = async (page, name) => {
  await page.evaluate(() => window.maze.draw());
  await page.screenshot({ path: `shots/${name}.png`, animations: 'disabled' });
};
const see = (page) => page.evaluate(() => {
  const s = window.maze.app.game.session;
  return { id: s.spec.id, seed: s.spec.seed, phase: s.phase, cell: s.cell, steps: s.steps, bumps: s.bumps, walls: window.maze.app.game.view.walls.reveals.length };
});
const inGarden = (page) => page.waitForFunction(() => window.maze.app.game?.spec.id.startsWith('lookout'), null, { timeout: 20000 });
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const same = async (b) => {
  await b.waitForTimeout(150);
  await both(b, 1);
  const [x, y] = [await see(a), await see(b)];
  assert.deepEqual({ ...x, walls: 0 }, { ...y, walls: 0 });
  return x;
};
const walk = (page, n = 1e9) => page.evaluate((n) => {
  const s = window.maze.app.game.session;
  const path = s.maze.solve(s.cell);
  for (let i = 1; i < path.length && i <= n; i++) {
    const [p, q] = [path[i - 1], path[i]];
    s.move(q.x > p.x ? 'right' : q.x < p.x ? 'left' : q.y > p.y ? 'up' : 'down');
    window.maze.step(0.26);
  }
}, n);
const point = async (page, x, y) => {
  const p = await page.evaluate(([x, y]) => window.maze.app.stage.toScreen(window.maze.app.stage.home.clone().set(x, 0, -y)), [x, y]);
  await page.mouse.move(p.x, p.y);
};

if (!part || part === 'devices') {
// 1. Two devices, joined by typing the code. The host looks.
await press(a, 'Play with a friend');
await step(a, 1);
await shot(a, 'lookout-lobby');
await press(a, 'I’ll look');
const code = await a.locator('.code').textContent();
await shot(a, 'lookout-code');
const b = await screen();
await press(b, 'Play with a friend');
await b.getByLabel('Your friend’s code').pressSequentially('kt1');
await b.keyboard.press('Enter');
assert.match(await b.locator('.problem').textContent(), /5 letters/);
await b.getByLabel('Your friend’s code').fill('');
await b.getByLabel('Your friend’s code').pressSequentially(code.toLowerCase());
assert.equal((await b.getByLabel('Your friend’s code').inputValue()).toUpperCase(), code);
await b.keyboard.press('Enter');
await Promise.all([inGarden(a), inGarden(b)]);
await both(b, 1.3);
assert.equal((await see(a)).walls, 1);
assert.equal((await see(b)).walls, 0, 'the walker never sees the lamp');
await point(a, 1.5, 1.5);
await a.keyboard.press('ArrowUp');
assert.equal((await see(a)).steps, 0, 'the lookout cannot walk');
await walk(b, 2);
await same(b);
await shot(a, 'lookout-1-looks');
await shot(b, 'lookout-1-walks');

// The lookout asks to start again; the walker's screen does it, and the lamp stays lit.
await a.keyboard.press('KeyR');
await b.waitForFunction(() => window.maze.app.game.session.steps === 0);
await both(b, 1.5);
const again = await same(b);
assert.equal(again.steps, 0);
assert.equal((await see(a)).walls, 1);

// A pause on the lookout's screen misses nothing.
await a.keyboard.press('Escape');
await walk(b, 1);
await b.waitForTimeout(150);
await press(a, 'Carry on');
assert.equal((await same(b)).steps, 1);

// To the door, then swap places from the guest's screen.
await walk(b);
await b.waitForTimeout(200);
await both(b, 3);
await step(a, 3);
await a.locator('.lookout-result').waitFor();
await shot(a, 'lookout-result');
await press(b, 'Next, swap places');
await b.waitForFunction(() => window.maze.app.game.spec.id === 'lookout-2');
await a.waitForFunction(() => window.maze.app.game.spec.id === 'lookout-2');
await both(b, 1.5);
assert.equal((await see(a)).walls, 0);
assert.equal((await see(b)).walls, 1);
await walk(a, 3);
await same(b);

// On to the biggest garden.
for (let l = 3; l <= 6; l++) {
  await walk(a);
  await a.waitForTimeout(150);
  await both(b, 3);
  await step(b, 3);
  await press(l % 2 ? a : b, 'Next garden');
  for (const p of [a, b]) await p.waitForFunction((l) => window.maze.app.game.spec.id === `lookout-${l}`, l);
  await both(b, 1.5);
}
await walk(a, 9);
await same(b);
const at = (await see(b)).cell;
await point(b, at.x + 0.7, at.y + 0.9);
await step(b, 1.5);
await shot(b, 'lookout-6-looks');
await step(a, 7);
await shot(a, 'lookout-6-walks');

// The guest reloads: the host notices, waits, and the same garden begins again.
await b.goto(`${g.url}?test&lookout=${code}`);
await a.getByText('Your friend is away').waitFor({ timeout: 20000 });
await shot(a, 'lookout-away');
await b.waitForFunction(() => window.maze?.app.game?.spec.id === 'lookout-6', null, { timeout: 30000 });
await both(b, 1.5);
assert.equal((await same(b)).steps, 0);

// A third screen is turned away without disturbing the two.
const c = await screen(`&lookout=${code}`);
await c.getByText('already playing').waitFor({ timeout: 20000 });
await walk(a, 2);
await same(b);
await c.close();

// The host leaves; the guest is told.
await a.evaluate(() => window.maze.app.title());
await b.getByText('Your friend is away').waitFor({ timeout: 20000 });
await press(b, 'Leave');
await b.getByRole('button', { name: 'Play with a friend' }).waitFor();
assert.ok(!b.url().includes('lookout='));
await b.close();
console.log('two devices: ok');
}

if (!part || part === 'windows') {
// 2. Two windows of one browser, by link. The host walks.
a = await screen();
await press(a, 'Play with a friend');
await press(a, 'I’ll walk');
const link = await a.locator('.code').textContent();
const w = await screen(`&lookout=${link}`, { beside: a });
await Promise.all([inGarden(a), inGarden(w)]);
await both(w, 1.5);
assert.equal((await see(w)).walls, 1);
await walk(a, 2);
await same(w);
await w.close();
await a.getByText('Your friend is away').waitFor({ timeout: 5000 });
await press(a, 'Leave');
await a.context().close();
console.log('two windows: ok');
}

if (!part || part === 'shared') {
// 3. One screen: mouse for the lamp, arrows for the walker.
a = g.page;
await g.go();
await press(a, 'Play with a friend');
await press(a, 'Share one screen');
await shot(a, 'lookout-share');
await press(a, 'Start');
await inGarden(a);
await step(a, 1.3);
await point(a, 2, 1);
const dir = await a.evaluate(() => { const s = window.maze.app.game.session; const [p, q] = s.maze.solve(); return q.x > p.x ? 'ArrowRight' : 'ArrowUp'; });
await a.keyboard.press(dir);
await step(a, 1);
assert.equal((await see(a)).steps, 1);
await shot(a, 'lookout-shared');
// Paused: arrows choose buttons and the walker stands still.
await a.keyboard.press('Escape');
await a.getByText('Paused').waitFor();
await a.keyboard.press('ArrowDown');
await step(a, 1);
await a.keyboard.press('Escape');
await step(a, 1);
assert.equal((await see(a)).steps, 1);
assert.equal((await see(a)).bumps, 0);

// 4. One phone, with the pad.
const phone = await screen('', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await phone.getByRole('button', { name: 'Play with a friend' }).tap();
await step(phone, 1);
await shot(phone, 'lookout-phone-lobby');
await phone.getByRole('button', { name: 'Share one screen' }).tap();
await phone.getByRole('button', { name: 'Start' }).tap();
await step(phone, 1.3);
const swipe = await phone.evaluate(() => {
  const s = window.maze.app.game.session;
  const [p, q] = s.maze.solve();
  const pad = document.querySelector('.walk-pad');
  const box = pad.getBoundingClientRect();
  const fire = (type, x, y) => pad.dispatchEvent(new PointerEvent(type, { pointerId: 5, clientX: x, clientY: y, bubbles: true }));
  const [x, y] = [box.x + 100, box.y + 100];
  const [dx, dy] = q.x > p.x ? [1, 0] : [0, -1];
  fire('pointerdown', x, y);
  for (let i = 1; i <= 8; i++) fire('pointermove', x + dx * i * 12, y + dy * i * 12);
  fire('pointerup', x, y);
  window.maze.step(1);
  return [s.steps, s.facing];
});
assert.equal(swipe[0], 1, 'one swipe is one tile');
assert.ok(['right', 'up'].includes(swipe[1]), 'and nothing after it');
await shot(phone, 'lookout-phone');
console.log('one screen: ok');
}

const expected = errors.filter((e) => !/WebSocket|ERR_/.test(e));
assert.deepEqual(expected, []);
console.log('lookout test passed');
await g.close();
http.close();
process.exit(0);
