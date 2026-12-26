import type { MazeOptions } from './maze';

export type ThemeName = 'day' | 'rain' | 'night';

/** Everything that defines one garden. Plain data, so it can be saved, sent or built from a date. */
export interface GardenSpec extends MazeOptions {
  id: string;
  name: string;
  /** Seconds the walls show at the start. 0 for no flash. */
  flash: number;
  /** Lantern lights per attempt. 0 hides the lantern. */
  lights: number;
  theme: ThemeName;
  /** Showers trace the walls and wash footprints away. */
  rain?: boolean;
  /** A moth sleeps here and flies to the lantern's light. */
  moth?: boolean;
  /** No starting again: being caught ends it for good. */
  oneAttempt?: boolean;
  /** One line shown as the garden opens. */
  hint?: string;
}

export interface Chapter {
  id: string;
  name: string;
  blurb: string;
  gardens: GardenSpec[];
}
