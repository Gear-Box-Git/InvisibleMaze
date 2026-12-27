import { keepAttempt } from '../daily/keepAttempt';
import { bells } from './bells';
import { cat } from './cat';
import type { GardenFeature } from './feature';
import { fireflies } from './fireflies';
import { gates } from './gates';
import { ice } from './ice';
import { lantern } from './lantern';
import { moth } from './moth';
import { pads } from './pads';
import { pools } from './pools';
import { rain } from './rain';
import { soundscape } from './soundscape';
import { wind } from './wind';

/** Every feature in the game. Order is update order. */
export const FEATURES: readonly GardenFeature[] = [
  lantern,
  rain,
  moth,
  ice,
  pools,
  gates,
  pads,
  bells,
  wind,
  fireflies,
  cat,
  soundscape,
  // Last, so that every other feature hears an attempt being picked up again.
  keepAttempt,
];
