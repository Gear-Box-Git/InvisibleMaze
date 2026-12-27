import { PadTiles } from '../render/tiles';
import type { GardenFeature } from './feature';
import { cellsOf } from './ice';

/** Lily pads carry you once and sink when you leave. Cut off from the door, you start again. Rules: core/ground.ts. */
export const pads: GardenFeature = {
  id: 'pads',
  applies: (spec) => !!spec.pads,
  start({ session, view, hud, sfx }) {
    const tiles = new PadTiles(cellsOf(session.maze, session.ground.pads), view.theme);
    view.root.add(tiles.root);
    const offs = [
      session.events.on('sink', ({ cell }) => {
        tiles.sink(cell);
        sfx.tone(330, 0.25, 0.06, 'sine', 0.08, 150);
        sfx.hush(0.35, 700, 0.06, 0.12);
      }),
      session.events.on('caught', ({ by }) => {
        if (by !== 'water') return;
        hud.say('No way on from here. The pads come back up and you start again.', 2.6);
        [330, 294, 220].forEach((f, i) => sfx.tone(f, 0.5, 0.08, 'triangle', i * 0.14));
      }),
      session.events.on('restart', () => tiles.reset()),
    ];
    return { update: (dt) => tiles.update(dt, session.position), dispose: () => offs.forEach((off) => off()) };
  },
};
