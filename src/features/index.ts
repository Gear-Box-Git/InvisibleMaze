import { keepAttempt } from '../daily/keepAttempt';
import type { GardenFeature } from './feature';
import { lantern } from './lantern';
import { rain } from './rain';
import { moth } from './moth';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  rain,
  moth,
  // Last, so that every other feature hears an attempt being picked up again.
  keepAttempt,
];
