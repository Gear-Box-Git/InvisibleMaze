import { keepAttempt } from '../daily/keepAttempt';
import type { GardenFeature } from './feature';
import { lantern } from './lantern';
import { moth } from './moth';
import { rain } from './rain';
import { soundscape } from './soundscape';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  rain,
  moth,
  soundscape,
  // Last, so that every other feature hears an attempt being picked up again.
  keepAttempt,
];
