// What differs inside the Android app: sharing, saving, the back button and playing without an address.
// Uses a stand-in for the app's side. Run: node tools/smoke-android.mjs
import assert from 'node:assert/strict';
import { openGame } from './harness.mjs';

const g = await openGame({ width: 1280, height: 800, touch: true });
await g.page.addInitScript(() => {
  window.calls = [];
  const note = (what) => (...args) => window.calls.push([what, ...args]) > 0;
  window.MazeAndroid = { canSave: () => true, savePicture: note('save'), sharePicture: note('share') };
});
await g.go();
const tap = (name) => g.page.getByRole('button', { name, exact: true }).tap();
const atTitle = () => g.page.evaluate(() => window.atTitle());
const back = () => g.page.keyboard.press('Escape'); // what MainActivity sends

assert.equal(await atTitle(), true);
for (const screen of ['Garden map', 'How it works', 'Settings', 'Daily maze', 'Play with a friend']) {
  await tap(screen);
  assert.equal(await atTitle(), false, `${screen} is not the title`);
  await back();
  assert.equal(await atTitle(), true, `back from ${screen}`);
}

await tap('Play with a friend');
await tap('I’ll look');
await g.page.getByRole('button', { name: 'Copy the code' }).waitFor();
assert.doesNotMatch(await g.page.locator('.lookout-panel').innerText(), /link|computer/i);
await back();
await back();
assert.equal(await atTitle(), true);

await tap('Daily maze');
await tap('Start');
await g.skipLook();
await back();
await g.page.getByRole('heading', { name: 'Paused' }).waitFor();
await back();
await g.walk();
await g.step(3);
await tap('Share picture');
await tap('Share');
await tap('Save picture');
await g.page.getByText('Saved with your downloads.').waitFor();
const calls = await g.page.evaluate(() => window.calls);
assert.deepEqual(calls.map((c) => c[0]), ['share', 'save']);
for (const [, name, data] of calls) {
  assert.match(name, /^invisible-maze-[\d-]+\.png$/);
  assert.equal(Buffer.from(data, 'base64').subarray(1, 4).toString(), 'PNG');
}
assert.doesNotMatch(calls[0][3], /https?:/, 'no address in the words');
await back();
assert.equal(await g.page.locator('dialog').count(), 0, 'back closes the picture first');
await back();
assert.equal(await atTitle(), true);
// Meeting a friend needs the internet, which a test may not have.
assert.deepEqual(g.errors.filter((e) => !e.includes('peerjs.com')), []);
await g.close();
console.log('android: ok');
