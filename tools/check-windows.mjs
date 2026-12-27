// Opens the finished Windows files and plays the first garden with real key presses. Windows only.
// Run after `npm run windows`: node tools/check-windows.mjs. Needs Playwright.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
mkdirSync('shots', { recursive: true });
const temp = mkdtempSync(path.join(tmpdir(), 'maze-'));

execFileSync('powershell', ['-NoProfile', '-Command', 'Expand-Archive', '-Path', 'desktop/out/InvisibleMaze-windows.zip', '-DestinationPath', `'${path.join(temp, 'zip')}'`]);

await check('zip', path.join(temp, 'zip', 'Invisible Maze.exe'), 9333);
await check('exe', path.resolve('desktop/out/InvisibleMaze.exe'), 9334);

async function check(name, file, port) {
  // Build machines have no graphics card. A folder of its own keeps the player's stars out of it.
  const args = [`--remote-debugging-port=${port}`, `--user-data-dir=${path.join(temp, `${name}-stars`)}`, '--enable-unsafe-swiftshader'];
  const program = spawn(file, args, { stdio: 'inherit' });
  let failed;
  program.on('error', (e) => (failed = e));
  try {
    const began = Date.now();
    let browser;
    while (!browser) {
      if (failed) throw failed;
      assert.equal(program.exitCode, null, `${name} closed by itself`);
      assert.ok(Date.now() - began < 120_000, `${name} did not open within two minutes`);
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => wait(500));
    }
    const context = browser.contexts()[0];
    const page = context.pages()[0] ?? (await context.waitForEvent('page'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.getByRole('button', { name: 'World map', exact: true }).waitFor();
    assert.match(page.url(), /^app:\/\/game\//);
    assert.equal(await page.evaluate(() => document.visibilityState), 'visible');
    await page.screenshot({ path: `shots/windows-${name}-title.png` });
    await page.goto('app://game/index.html?test&garden=first-1');
    await page.waitForFunction(() => window.maze);
    await page.evaluate(() => {
      const s = window.maze.app.game.session;
      for (let i = 0; i < 2000 && (s.phase !== 'walk' || s.held); i++) window.maze.step(1 / 60);
    });
    for (let i = 0; i < 200; i++) {
      const dir = await page.evaluate(() => {
        const s = window.maze.app.game.session;
        return s.phase === 'walk' ? s.route()[0] : null;
      });
      if (!dir) break;
      await page.keyboard.press(`Arrow${dir[0].toUpperCase()}${dir.slice(1)}`);
      await page.evaluate(() => window.maze.step(0.3));
    }
    assert.equal(await page.evaluate(() => window.maze.app.game.session.phase), 'won');
    await page.evaluate(() => {
      window.maze.step(3);
      window.maze.draw();
    });
    await page.screenshot({ path: `shots/windows-${name}-won.png` });
    assert.deepEqual(errors, []);
    console.log(`${name}: opened after ${Math.round((Date.now() - began) / 1000)} s and played to the door`);
    await browser.close();
  } finally {
    if (program.pid) try { execFileSync('taskkill', ['/PID', String(program.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* already closed */ }
  }
}
