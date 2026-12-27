import { PoolTiles } from '../render/tiles';
import type { GardenFeature } from './feature';

/** Moon pools: step into one and come up in its twin. Rules: core/ground.ts. */
export const pools: GardenFeature = {
  id: 'pools',
  applies: (spec) => !!spec.pools,
  start({ session, view, sfx }) {
    const tiles = new PoolTiles(session.ground.pools, view.theme);
    view.root.add(tiles.root);
    const off = session.events.on('warp', ({ from, to }) => {
      tiles.flare(from);
      tiles.flare(to);
      [523, 659, 784, 1047].forEach((f, i) => sfx.tone(f, 0.5, 0.05, 'sine', i * 0.09, f * 1.02));
      sfx.hush(0.5, 900, 0.07);
    });
    return { update: (dt) => tiles.update(dt), dispose: off };
  },
};
