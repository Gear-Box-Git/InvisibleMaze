import type { GardenSession } from '../core/session';
import type { Sfx } from './sfx';

/** Plays the core sounds of a garden. Returns a function that disconnects them. */
export function bindSessionSounds(session: GardenSession, sfx: Sfx): () => void {
  const e = session.events;
  // Left and right in the garden are left and right in the ears, but only a little.
  const pan = () => (session.position.x / session.maze.width - 0.5) * 0.9;
  sfx.scene(session.spec.theme);
  const offs = [
    e.on('phase', ({ phase, from }) => {
      if (phase === 'look') sfx.wallsUp();
      if (phase === 'walk' && from === 'look') sfx.wallsGone();
    }),
    e.on('step', () => sfx.step(pan())),
    e.on('bump', ({ run }) => sfx.bump(run.to - run.from, pan())),
    e.on('slidInto', ({ run }) => sfx.bump(run.to - run.from, pan())),
    e.on('edge', () => sfx.edge(pan())),
    e.on('lantern', () => sfx.lantern()),
    e.on('lanternEmpty', () => sfx.empty()),
    e.on('won', () => sfx.win()),
  ];
  return () => offs.forEach((off) => off());
}
