import { gateRun } from '../core/ground';
import { GATE_COLORS, StoneTiles } from '../render/tiles';
import type { Reveal } from '../render/walls';
import type { GardenFeature } from './feature';

/** An open gate lies this high: a line in the floor. */
const OPEN = 0.05;
/** Seconds the gates can be seen while they swap. */
const SHOW = 1.3;

/** Orange and blue gates in the glass. A turning stone opens one kind and shuts the other. Rules: core/ground.ts. */
export const gates: GardenFeature = {
  id: 'gates',
  applies: (spec) => !!spec.gates,
  start({ session, view, sfx }) {
    const { ground } = session;
    const stones = new StoneTiles(ground.stones, view.theme);
    view.root.add(stones.root);
    const glass = GATE_COLORS.map(({ face, top }, group) => {
      const g = view.walls.addGlass(ground.gates.filter((o) => o.group === group).map(gateRun), face, top);
      g.rise = ground.phase === group ? 1 : OPEN;
      return g;
    });
    let shown: Reveal[] = [];
    let age = 0;
    const hide = () => {
      shown.forEach((r) => r.remove());
      shown = [];
    };
    const offs = [
      session.events.on('gates', ({ cell, phase }) => {
        stones.turn(phase, cell);
        hide();
        age = 0;
        shown = ground.gates.map((g) => {
          const r = gateRun(g);
          const mid = (r.from + r.to) / 2;
          return r.axis === 'x' ? view.walls.addReveal(mid, -r.at, 0.85, 0) : view.walls.addReveal(r.at, -mid, 0.85, 0);
        });
        sfx.hush(0.3, 300, 0.2);
        [196, 294, phase ? 392 : 247].forEach((f, i) => sfx.tone(f, 0.6, 0.08, 'triangle', 0.05 + i * 0.1));
      }),
      session.events.on('restart', () => {
        hide();
        stones.turn(0);
      }),
    ];
    return {
      update(dt) {
        stones.update(dt);
        glass.forEach((g, i) => (g.rise += ((ground.phase === i ? 1 : OPEN) - g.rise) * (1 - Math.exp(-dt * 7))));
        if (!shown.length) return;
        age += dt;
        for (const r of shown) r.strength = Math.min(1, age * 8) * Math.min(1, Math.max(0, (SHOW - age) * 3));
        if (age > SHOW) hide();
      },
      dispose() {
        hide();
        offs.forEach((off) => off());
      },
    };
  },
};
