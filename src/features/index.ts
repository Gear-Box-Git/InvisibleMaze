import { keepAttempt } from '../daily/keepAttempt';
import type { GardenFeature } from './feature';
import { lantern } from './lantern';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  // Last, so that every other feature hears an attempt being picked up again.
  keepAttempt,
];
