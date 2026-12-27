// Opens the game in test mode, where nothing moves until you call step().
// Needs Playwright (npm i --no-save playwright, or a global install).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');

export async function openGame({ garden, width = 1280, height = 720, touch = false, query = '' } = {}) {
  const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && errors.push(m.text()));
  const go = async (id) => {
    await page.goto(`${url}?test${id ? `&garden=${id}` : ''}${query}`);
    await page.waitForFunction(() => window.maze);
    await page.evaluate(() => document.fonts.ready);
  };
  await go(garden);
  mkdirSync('shots', { recursive: true });
  return {
    page,
    errors,
    url,
    go,
    /** Move the game's clock on. */
    step: (s) => page.evaluate((s) => window.maze.step(s), s),
    /** Phase, tile and counts of the garden being played. */
    state: () => page.evaluate(() => {
      const s = window.maze.app.game.session;
      return { id: s.spec.id, phase: s.phase, cell: s.cell, steps: s.steps, bumps: s.bumps, lights: s.lightsLeft };
    }),
    /** Skip to the moment the walls have gone. */
    skipLook: () => page.evaluate(() => {
      const s = window.maze.app.game.session;
      for (let i = 0; i < 2000 && (s.phase !== 'walk' || s.held); i++) window.maze.step(1 / 60);
      window.maze.step(0.6);
    }),
    /** Walk a shortest way to the open door, all of it or the first `n` presses. Finds the way anew after each one, as wind may push. */
    walk: (n = Infinity) => page.evaluate((n) => {
      const s = window.maze.app.game.session;
      for (let i = 0; i < n && s.phase === 'walk'; i++) {
        while (s.held || s.motionKind) window.maze.step(1 / 60); // a shower, a gust, a slide
        if (s.phase !== 'walk') break;
        const [dir] = s.route();
        s.move(dir);
        window.maze.step(0.26);
        while (s.motionKind) window.maze.step(1 / 60);
      }
    }, n === Infinity ? 1e3 : n),
    /** Directions that end at a hidden wall from here. */
    walls: () => page.evaluate(() => {
      const s = window.maze.app.game.session;
      return ['up', 'right', 'down', 'left'].filter((d) => s.ground.runAt(s.cell, d));
    }),
    shot: async (name) => {
      await page.evaluate(() => window.maze.draw());
      await page.screenshot({ path: `shots/${name}.png`, animations: 'disabled' });
      return `shots/${name}.png`;
    },
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}
