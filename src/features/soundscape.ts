import { CALM } from '../audio/sfx';
import { TIMING } from '../core/session';
import type { GardenFeature } from './feature';

/** Longer than most of the moth's flights. */
const HUNTED = 3.6;
/** The door can be heard from this many tiles away. */
const EARSHOT = 4;

/** The sounds that follow the garden from moment to moment. Single sounds are in audio/sessionSounds.ts. */
export const soundscape: GardenFeature = {
  id: 'soundscape',
  applies: () => true,
  start({ spec, session, sfx }) {
    let hunted = 0;
    let lit = 0;
    let shown = 0;
    const calm = () => {
      hunted = lit = 0;
      sfx.mood(CALM);
    };
    const offs = [
      session.events.on('lantern', () => {
        lit = TIMING.lantern;
        if (spec.moth) hunted = HUNTED;
      }),
      session.events.on('restart', calm),
    ];
    return {
      update(dt) {
        const look = session.phase === 'look';
        // The first number is covered by the walls going up.
        const left = Math.ceil(session.lookLeft);
        if (look && left !== shown && left > 0 && left < spec.flash) sfx.tick(left);
        shown = left;

        lit = Math.max(0, lit - dt);
        hunted = session.phase === 'walk' ? Math.max(0, hunted - dt) : 0;
        const { x, y } = session.position;
        const away = Math.hypot(x - session.maze.goal.x - 0.5, y - session.maze.goal.y - 0.5);
        sfx.mood({
          looking: look,
          tension: hunted > 0 ? 1 : 0,
          glass: look ? 1 : lit > 0 ? 0.8 : 0,
          door: session.phase === 'walk' ? Math.max(0, 1 - away / EARSHOT) : 0,
        });
      },
      dispose() {
        calm();
        offs.forEach((off) => off());
      },
    };
  },
};
