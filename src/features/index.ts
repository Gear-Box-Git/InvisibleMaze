import type { GardenFeature } from './feature';
import { lantern } from './lantern';
import { rain } from './rain';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  rain,
];
