import { WallCat } from '../core/rules/cat';
import { CatModel, PawPrints } from '../render/cat';
import { WALL_HEIGHT, type Reveal } from '../render/walls';
import type { GardenFeature } from './feature';

const BORDER = 0.25;
/** Seconds a paw print lasts. */
const LAST = 7;
const APART = 0.17;

/** A cat strolls along the tops of the walls, so wherever it walks there is a wall. Rules: core/rules/cat.ts. */
export const cat: GardenFeature = {
  id: 'cat',
  applies: (spec) => !!spec.cat,
  start({ spec, session, view, sfx }) {
    const brain = new WallCat(session.maze, spec.cat!, spec.seed);
    const model = new CatModel();
    const prints = new PawPrints(LAST);
    view.root.add(model.root, prints.mesh);
    let lit: Reveal = view.walls.addReveal(0, 0, 0.95, 0);
    let y = WALL_HEIGHT;
    let heading = 0;
    let last = { x: brain.x, y: brain.y };
    let side = 1;
    const off = session.events.on('restart', () => {
      brain.reset();
      prints.clear();
      last = { x: brain.x, y: brain.y };
      lit = view.walls.addReveal(0, 0, 0.95, 0);
    });
    const update = (dt: number) => {
      const leaping = brain.leap !== null;
      // It sits still until the walker may walk.
      if (session.phase === 'walk') brain.update(dt);
      if (leaping && brain.leap === null) sfx.tone(520, 0.12, 0.03, 'sine', 0, 380);
      const { x, y: gy, heading: to } = brain;
      if (brain.onWall && Math.hypot(x - last.x, gy - last.y) >= APART) {
        last = { x, y: gy };
        side = -side;
        prints.put(x + to.y * side * 0.022, -gy + to.x * side * 0.022);
      }
      const want = Math.atan2(to.x, -to.y);
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * (1 - Math.exp(-dt * 14));
      y += ((brain.onWall || leaping ? WALL_HEIGHT : BORDER) - y) * (1 - Math.exp(-dt * 12));
      const arc = brain.leap === null ? 0 : Math.sin(brain.leap * Math.PI);
      model.update(dt, { x, y: y + arc * 0.55, z: -gy, heading, walk: session.phase === 'walk' && !leaping ? 1 : 0, leap: arc });
      prints.update(dt);
      lit.x = x;
      lit.z = -gy;
      const shows = brain.onWall && session.phase === 'walk';
      lit.strength += (Number(shows) * 0.95 - lit.strength) * Math.min(1, dt * 9);
    };
    update(0);
    return {
      update,
      dispose() {
        lit.remove();
        off();
      },
    };
  },
};
