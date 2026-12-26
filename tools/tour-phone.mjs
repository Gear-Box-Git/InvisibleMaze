// The same on a phone, by touch. Run: node tools/tour-phone.mjs
import { openGame } from './harness.mjs';

const g = await openGame({ width: 390, height: 844, touch: true });
await g.step(1.5);
await g.shot('phone-title');
await g.page.getByRole('button', { name: 'Play', exact: true }).tap();
await g.step(2);
await g.shot('phone-first');
await g.go('night-5');
await g.step(2.5);
await g.shot('phone-flash');
await g.skipLook();
const before = await g.state();
// A swipe to the right, along the front edge.
await g.page.mouse.move(150, 650);
await g.page.mouse.down();
await g.page.mouse.move(210, 640, { steps: 4 });
await g.page.mouse.up();
await g.step(0.4);
console.log('swipe right:', before.cell, '->', (await g.state()).cell);
await g.page.locator('.big-lantern').tap();
await g.step(0.5);
await g.shot('phone-lantern');
await g.step(1);
await g.walk();
await g.step(3);
await g.shot('phone-result');
console.log(await g.state(), g.errors);
await g.close();
