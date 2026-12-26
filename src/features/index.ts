import type { GardenFeature } from './feature';
import { lantern } from './lantern';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
];
