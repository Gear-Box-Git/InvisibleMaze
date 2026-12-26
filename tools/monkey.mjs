// Presses keys and buttons at random for a minute, looking for errors and dead ends. Run: node tools/monkey.mjs [seed]
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const seed = Number(process.argv[2] ?? 1);
const small = seed % 2 === 0;
const g = await openGame(small ? { width: 390, height: 700, touch: true } : { width: 640, height: 360 });
const { page } = g;
let s = seed;
const rnd = (n) => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) % 65521 % n;
const KEYS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'KeyW', 'KeyD', 'Space', 'KeyR', 'Escape', 'Enter', 'Tab'];
const log = [];
const seen = new Set();
const end = Date.now() + 50000;
let presses = 0;
let stuck = 0;
while (Date.now() < end) {
  const roll = rnd(10);
  if (roll < 5) {
    const k = KEYS[rnd(KEYS.length)];
    log.push(k);
    await page.keyboard.press(k);
  } else if (roll < 7) {
    // Any button on screen, except those that open the system's own windows.
    const label = await page.evaluate((r) => {
      const all = [...document.querySelectorAll('#ui button')].filter((b) => b.offsetParent && !b.disabled && !/Send|Copy|Save|Share/.test(b.textContent));
      const b = all[r % all.length];
      b?.click();
      return b ? b.textContent || b.ariaLabel : null;
    }, rnd(1000));
    log.push(`[${label}]`);
  } else if (roll === 7) {
    log.push('walk');
    await g.page.evaluate((n) => {
      const game = window.maze.app.game;
      const s = game?.session;
      if (!s?.canMove || game.paused) return;
      const path = s.maze.solve(s.cell);
      for (let i = 1; i < path.length && i <= n; i++) {
        const [dx, dy] = [path[i].x - path[i - 1].x, path[i].y - path[i - 1].y];
        s.move(dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'up' : 'down');
        window.maze.step(0.26);
      }
    }, rnd(30));
  }
  await g.step([0.05, 0.3, 1, 4][rnd(4)]);
  if (presses++ % 12 === 0) await page.evaluate(() => window.maze.draw());
  const now = await page.evaluate(() => {
    const { app } = window.maze;
    const panels = document.querySelectorAll('#ui > .title, #ui > .panel, #ui > .result, #ui > .map').length;
    const p = app.game?.session.position;
    return { what: app.map ? 'map' : app.game?.spec.id, panels, buttons: [...document.querySelectorAll('#ui button')].filter((b) => b.offsetParent).length, sane: !p || (Number.isFinite(p.x) && Number.isFinite(p.y)), children: app.stage.scene.children.length };
  });
  seen.add(now.what);
  stuck = now.buttons ? 0 : stuck + 1;
  const tail = log.slice(-15).join(' ');
  // Without the internet the lookout's meeting place can't be reached. The game says so itself.
  assert.deepEqual(g.errors.filter((e) => !/WebSocket|peerjs|ERR_/i.test(e)), [], tail);
  assert.ok(now.sane && now.panels <= 1 && now.children <= 1 && stuck < 4, `${JSON.stringify(now)} after ${tail}`);
}
console.log(`seed ${seed}: ${presses} actions, no errors. Visited ${[...seen].join(' ')}`);
await g.close();
