import type { MazeOptions } from './maze';
import type { GroundOptions } from './ground';
import type { RainOptions } from './rules/rain';
import type { WindOptions } from './rules/wind';

export type ThemeName = 'day' | 'rain' | 'night' | 'autumn' | 'frost' | 'dusk' | 'pond' | 'glade' | 'moon';

/** Each theme's family: which music plays, and whether the menus are teal or purple. */
export type Mood = 'day' | 'rain' | 'night';
export const MOOD: Record<ThemeName, Mood> = {
  day: 'day', rain: 'rain', night: 'night', autumn: 'day', frost: 'rain', dusk: 'day', pond: 'day', glade: 'night', moon: 'night',
};

/** Everything that defines one garden. Plain data, so it can be saved, sent or built from a date. */
export interface GardenSpec extends MazeOptions, GroundOptions {
  id: string;
  name: string;
  /** Seconds the walls show at the start. 0 for no flash. */
  flash: number;
  /** Lantern lights per attempt. 0 hides the lantern. */
  lights: number;
  theme: ThemeName;
  /** Showers trace the walls and wash footprints away. */
  rain?: boolean;
  /** Changes to the usual showers. */
  shower?: Partial<RainOptions>;
  /** A moth sleeps here and flies to the lantern's light. */
  moth?: boolean;
  /** How fast it flies, in tiles per second. */
  mothSpeed?: number;
  /** Gusts push the walker along, unless a wall gives shelter. Leaves pile up against the walls. */
  wind?: Partial<WindOptions>;
  /** This many fireflies drift about, each lighting the walls around it. */
  fireflies?: number;
  /** A cat walks along the tops of the walls, this many tiles per second. */
  cat?: number;
  /** No starting again: being caught ends it for good. */
  oneAttempt?: boolean;
  /** One line shown as the garden opens. */
  hint?: string;
}

/** One place on the world map, with its own map of gardens. */
export interface Chapter {
  id: string;
  name: string;
  /** What is special here, in one line. */
  blurb: string;
  theme: ThemeName;
  /** Opens once enough gardens are finished in any one of these places. Without it, open from the start. */
  after?: readonly string[];
  /** Opens once enough gardens are finished in every other place. */
  last?: boolean;
  gardens: GardenSpec[];
}
