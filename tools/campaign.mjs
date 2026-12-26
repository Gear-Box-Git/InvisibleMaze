// Plays the whole game from an empty save: every garden in order through the buttons, then the end.
// Run: node tools/campaign.mjs   Pictures: shots/campaign-*.png
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ width: 960, height: 540 });
const { page } = g;
page.setDefaultTimeout(8000);
await page.getByRole('button', { name: 'Play', exact: true }).click();
const seen = [];
for (;;) {
  const id = (await g.state()).id;
  seen.push(id);
  await g.step(2.4);
  if (/-(1|5)$/.test(id) || id === 'first-4') await g.shot(`campaign-${id}`);
  await g.skipLook();
  await g.step(id.startsWith('rain') ? 3 : 0);
  await g.walk();
  await g.step(2.5);
  const s = await g.state();
  assert.deepEqual([s.id, s.phase, s.bumps], [id, 'won', 0]);
  await page.locator('.result').waitFor();
  const next = page.getByRole('button', { name: /^Next/ });
  if (!(await next.count())) break;
  await next.click();
  assert.ok(seen.length < 40);
}
await g.shot('campaign-end');
assert.equal(new Set(seen).size, 19);
await g.go();
await g.step(1.5);
await g.shot('campaign-title');
await page.getByRole('button', { name: 'Choose a garden' }).click();
await g.step(1);
await g.shot('campaign-map');
assert.deepEqual(g.errors, []);
console.log('campaign finished:', seen.join(' '));
await g.close();
