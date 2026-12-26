import type { GardenFeature } from './feature';
import { lantern } from './lantern';
import { soundscape } from './soundscape';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  soundscape,
];
