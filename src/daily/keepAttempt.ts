import { dayOf } from '../core/rules/daily';
import type { GardenFeature } from '../features/feature';
import { dailyLog } from './log';
import { bringOut, retrace } from './retrace';

/** While the walls are up, note how much of the look is spent this often. */
const LOOK_NOTE = 0.2;

/** Writes down the day's attempt as it happens, and picks it up again after leaving or a reload. */
export const keepAttempt: GardenFeature = {
  id: 'keep-attempt',
  applies: (spec) => dayOf(spec.id) !== null,
  start({ spec, session, view }) {
    const day = dayOf(spec.id)!;
    const note = () => dailyLog.put(day, session.save());
    let since = 0;

    const saved = dailyLog.get(day);
    if (saved && session.resume(saved)) {
      // Rain would have washed the older prints away.
      if (session.over || !spec.rain) retrace(view.footprints, session.trail);
      // Looking back at a finished garden: no need to wait for the walker to leave.
      if (session.over) session.phaseTime = 60;
    }
    if (session.over) bringOut(view);
    if (session.phase === 'caught') view.walls.flashUp();

    const e = session.events;
    const offs = [
      e.on('step', note),
      e.on('bump', note),
      e.on('lantern', note),
      e.on('won', () => {
        note();
        bringOut(view);
      }),
      e.on('caught', () => {
        note();
        view.walls.flashUp();
        bringOut(view);
      }),
      e.on('phase', ({ phase }) => phase === 'walk' && note()),
    ];
    return {
      update(dt) {
        if (session.phase !== 'look') return;
        since += dt;
        if (since < LOOK_NOTE) return;
        since = 0;
        note();
      },
      dispose() {
        note();
        offs.forEach((off) => off());
      },
    };
  },
};
