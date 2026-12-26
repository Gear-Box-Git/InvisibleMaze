import type { GardenSession } from '../core/session';
import type { Sfx } from './sfx';

/** Plays the core sounds of a garden. Returns a function that disconnects them. */
export function bindSessionSounds(session: GardenSession, sfx: Sfx): () => void {
  const e = session.events;
  const offs = [
    e.on('phase', ({ phase, from }) => {
      if (phase === 'look') sfx.wallsUp();
      if (phase === 'walk' && from === 'look') sfx.wallsGone();
    }),
    e.on('step', () => sfx.step()),
    e.on('bump', () => sfx.bump()),
    e.on('edge', () => sfx.edge()),
    e.on('lantern', () => sfx.lantern()),
    e.on('lanternEmpty', () => sfx.empty()),
    e.on('won', () => sfx.win()),
  ];
  return () => offs.forEach((off) => off());
}
