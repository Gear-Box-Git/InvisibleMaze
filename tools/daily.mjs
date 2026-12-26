// Plays the daily maze like a visitor would: leaves, reloads, finishes, shares. Pictures go to shots/.
// Run: node tools/daily.mjs, or one part of it: day, others, phone
import assert from 'node:assert/strict';
import { copyFileSync } from 'node:fs';
import { openGame } from './harness.mjs';

async function open() {
  const g = await openGame();
  const { page } = g;
  const button = (name) => page.getByRole('button', { name, exact: true });
  const day = (d) => page.clock.setFixedTime(new Date(`${d}T15:20:00`));
  const enter = async (start = 'Start') => {
    await button('Daily maze').click();
    await button(start).click();
  };
  const tick = () => page.waitForTimeout(50);

  const picture = async (name) => {
    await button('Share picture').click();
    await button('Save picture').waitFor({ timeout: 60000 });
    const [file] = await Promise.all([page.waitForEvent('download'), button('Save picture').click()]);
    copyFileSync(await file.path(), `shots/${name}.png`);
    return file.suggestedFilename();
  };
  return { g, page, button, day, enter, tick, picture };
}

const parts = {
  async day() {
    const { g, page, button, day, enter, tick, picture } = await open();
    // Monday: a small garden by day.
    await day('2026-12-28');
    await g.go();
    await g.step(1.5);
    await button('Daily maze').click();
    await g.shot('daily-intro');
    await button('Start').click();
    await g.step(1.1 + 2);
    await g.shot('daily-look');

    // Leaving during the look does not buy a second one.
    await g.go();
    await enter('Carry on');
    await g.step(1.15);
    const left = await page.evaluate(() => window.maze.app.game.session.lookLeft);
    assert.ok(left > 0.5 && left < 1.3, `look left after a reload: ${left}`);
    await g.skipLook();

    await g.walk(3);
    await page.keyboard.press('Space');
    await g.step(1.5);
    const [wall] = await g.walls();
    await page.evaluate((d) => window.maze.app.game.session.move(d), wall);
    await g.step(1.2);
    const before = await g.state();
    await page.keyboard.press('KeyR');
    assert.deepEqual(await g.state(), before, 'R must not start a daily again');
    await g.go();
    await enter('Carry on');
    await g.step(1);
    assert.deepEqual(await g.state(), before, 'a reload goes on from the same place');
    await g.shot('daily-resumed');
    await g.walk();
    await g.step(2.2);
    await button('Share picture').waitFor();
    await g.shot('daily-result');

    // The door is reached: opening it again shows the walk, not a new attempt.
    await g.go();
    await button('Daily maze').click();
    await g.step(1.2);
    await button('Share picture').waitFor();
    assert.equal((await g.state()).phase, 'won');
    await g.shot('daily-look-back');
    assert.equal(await page.evaluate(() => localStorage.getItem('invisible-maze/progress')), null, 'campaign stars untouched');

    assert.equal(await picture('share-day'), 'invisible-maze-2026-12-28.png');
    await g.shot('daily-share');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy words').click();
    await tick();
    console.log(await page.evaluate(() => navigator.clipboard.readText()));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').count(), 0);
    await g.shot('daily-after-share');
    await button('Back').click();
    assert.ok(await button('Daily maze').isVisible());
    assert.deepEqual(g.errors, []);
    await g.close();
  },

  async others() {
    const { g, page, button, day, enter, picture } = await open();
    // The other kinds of day.
    for (const [date, name] of [['2026-12-30', 'rain'], ['2027-01-03', 'night']]) {
      await day(date);
      await g.go();
      await enter();
      await page.evaluate(() => { const s = window.maze.app.game.session; for (let i = 0; i < 3000 && (s.phase !== 'walk' || s.held); i++) window.maze.step(1 / 60); });
      await g.shot(`daily-${name}`);
      for (let i = 0; i < 40 && (await g.state()).phase !== 'won'; i++) {
        await g.walk(4);
        await page.evaluate(() => { const s = window.maze.app.game.session; for (let i = 0; i < 3000 && s.held; i++) window.maze.step(1 / 60); });
      }
      await g.step(2.2);
      await picture(`share-${name}`);
    }

    // Caught: the only attempt is over, and stays so.
    await day('2027-01-01');
    await g.go();
    await enter();
    await g.skipLook();
    await g.walk(6);
    await page.evaluate(() => window.maze.app.game.session.fail('moth'));
    await g.step(3);
    await g.shot('daily-caught');
    await picture('share-caught');
    await g.go();
    await button('Daily maze').click();
    await g.step(1.2);
    assert.equal((await g.state()).phase, 'caught');
    await g.shot('daily-caught-back');

    // A shared link lands on the daily.
    await page.goto(`${g.url}?test&mode=daily`);
    await page.waitForFunction(() => window.maze);
    await g.step(0.5);
    assert.ok(await button('Share picture').isVisible());
    await day('2027-01-02');
    await page.goto(`${g.url}?test&mode=daily`);
    await page.waitForFunction(() => window.maze);
    await g.step(1.5);
    assert.ok(await button('Start').isVisible());
    await g.shot('daily-link');
    assert.deepEqual(g.errors, []);
    await g.close();
  },

  async phone() {
    // A phone, by touch, with the system's share sheet.
    const p = await openGame({ width: 390, height: 844, touch: true });
    await p.page.clock.setFixedTime(new Date('2027-01-03T09:00:00'));
    await p.page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async (d) => { window.shared = { files: d.files.length, type: d.files[0].type, size: d.files[0].size, text: d.text }; };
    });
    await p.go();
    await p.step(1.5);
    await p.page.getByRole('button', { name: 'Daily maze' }).tap();
    await p.shot('daily-phone-intro');
    await p.page.getByRole('button', { name: 'Start' }).tap();
    await p.skipLook();
    await p.walk();
    await p.step(3);
    await p.shot('daily-phone-result');
    await p.page.getByRole('button', { name: 'Share picture' }).tap();
    await p.page.getByRole('button', { name: 'Share', exact: true }).tap({ timeout: 60000 });
    await p.page.waitForFunction(() => window.shared);
    const shared = await p.page.evaluate(() => window.shared);
    assert.ok(shared.files === 1 && shared.type === 'image/png' && shared.size > 50000);
    await p.shot('daily-phone-share');
    assert.deepEqual(p.errors, []);
    await p.close();
  },
};

const only = process.argv[2];
await Promise.all((only ? [only] : Object.keys(parts)).map((name) => parts[name]()));
console.log('daily maze passed');
