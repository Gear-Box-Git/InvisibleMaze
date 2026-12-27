import { DELTA } from '../core/grid';
import { sheltered, STIR, Wind } from '../core/rules/wind';
import { Leaves } from '../render/leaves';
import type { GardenFeature } from './feature';

/** Seconds the leaves lie against the walls. */
const LIE = 3;

/** Gusts carry leaves that pile up against the walls, and push a walker who has no shelter. Rules: core/rules/wind.ts. */
export const wind: GardenFeature = {
  id: 'wind',
  applies: (spec) => !!spec.wind,
  start({ spec, session, view, hud, sfx }) {
    const air = new Wind(spec.wind!, spec.seed);
    const leaves = new Leaves(session.maze);
    view.root.add(leaves.root);
    let gusts = 0;
    let breath = 0;
    /** Pushes that wait for a step to end. */
    let due = 0;
    const offs = [
      session.events.on('restart', () => {
        air.reset();
        leaves.clear();
        gusts = due = 0;
        session.held = false;
      }),
      session.events.on('phase', ({ phase }) => {
        if (phase !== 'walk') session.held = false;
      }),
    ];
    return {
      update(dt) {
        leaves.update(dt);
        if (session.phase !== 'walk') return;
        if (air.update(dt)) due++;
        else if (!air.blowing) due = 0;
        if (air.count !== gusts) {
          gusts = air.count;
          leaves.blow(air.dir, gusts, STIR, LIE);
        }
        // Nobody walks against a gust. A step under way is finished first.
        session.held = air.blowing;
        if (due && !session.motionKind) {
          due--;
          if (!sheltered(session.maze, session.cell, air.dir)) {
            if (session.push(air.dir)) sfx.edge();
          } else if (spec.hint) hud.say('The wall behind you keeps the wind off.', 1.6);
        }
        breath -= dt;
        if ((air.stirring || air.blowing) && breath <= 0) {
          breath = 0.08;
          const k = air.blowing ? 1 : 0.35 * (air.time / STIR);
          sfx.hush(0.4, 380 + Math.random() * 500, 0.11 * k, 0, DELTA[air.dir].x * -0.5);
        }
      },
      dispose() {
        session.held = false;
        offs.forEach((off) => off());
      },
    };
  },
};
