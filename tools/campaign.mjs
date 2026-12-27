// Plays the whole game from an empty save: every place in turn through the maps and buttons, then the end.
// Run: node tools/campaign.mjs [pictures]   With pictures of every garden: shots/campaign-*.png
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ width: 960, height: 540 });
const { page } = g;
page.setDefaultTimeout(8000);
const places = await page.evaluate(async () => (await import('/src/content/gardens.ts')).CHAPTERS.map((c) => ({ id: c.id, name: c.name, gardens: c.gardens.map((x) => x.id), first: c.gardens[0].name })));
const seen = [];
await page.getByRole('button', { name: 'Play', exact: true }).click();
for (const [i, place] of places.entries()) {
  if (i) {
    await page.getByRole('button', { name: new RegExp(`^${place.name}, 0 of`) }).click();
    await page.getByRole('button', { name: `${place.first}, 0 of 3 stars` }).click();
  }
  for (const id of place.gardens) {
    assert.equal((await g.state()).id, id);
    seen.push(id);
    await g.step(2.4);
    if (process.argv[2]) await g.shot(`campaign-${id}`);
    await g.skipLook();
    await g.walk();
    await g.step(2.5);
    const s = await g.state();
    assert.deepEqual([s.id, s.phase, s.bumps], [id, 'won', 0]);
    await page.locator('.result').waitFor();
    // A place that was just finished has no next garden: back to the world map.
    const next = page.getByRole('button', { name: /^Next/ });
    assert.equal(await next.count(), id === place.gardens.at(-1) ? 0 : 1);
    if (await next.count()) await next.click();
  }
  assert.match(await page.locator('.result h2').textContent(), i === places.length - 1 ? /every garden/ : new RegExp(`${place.name} complete`));
  if (i < places.length - 1) await page.getByRole('button', { name: 'World map' }).click();
}
await g.shot('campaign-end');
assert.equal(new Set(seen).size, places.flatMap((p) => p.gardens).length);
await g.go();
await g.step(1.5);
await g.shot('campaign-title');
await page.getByRole('button', { name: 'Choose a garden' }).click();
await g.step(1);
await g.shot('campaign-map');
assert.deepEqual(g.errors, []);
console.log(`campaign finished: ${places.length} places, ${seen.length} gardens`);
await g.close();
