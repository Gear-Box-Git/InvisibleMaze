import type { Cell } from '../core/grid';
import type { Maze } from '../core/maze';
import { iceTiles } from '../render/tiles';
import type { GardenFeature } from './feature';

export const cellsOf = (maze: Maze, set: ReadonlySet<number>): Cell[] => [...set].map((i) => ({ x: i % maze.width, y: Math.floor(i / maze.width) }));

/** Ice: the walker slides until a wall or a dry tile stops them. Rules: core/ground.ts. */
export const ice: GardenFeature = {
  id: 'ice',
  applies: (spec) => !!spec.ice,
  start({ session, view, sfx }) {
    view.root.add(iceTiles(cellsOf(session.maze, session.ground.ice)));
    const off = session.events.on('carried', ({ by }) => {
      if (by === 'slide') sfx.hush(0.22, 5200, 0.05);
    });
    return { dispose: off };
  },
};
