import type { Chapter, GardenSpec } from '../core/spec';
import { bellGarden } from './chapters/bells';
import { catWalk } from './chapters/cat';
import { courtyard } from './chapters/courtyard';
import { farIsland } from './chapters/far';
import { fireflyWood } from './chapters/fireflies';
import { firstSteps } from './chapters/firstSteps';
import { frostGarden } from './chapters/frost';
import { gateGarden } from './chapters/gates';
import { lilyPond } from './chapters/lilies';
import { nightGarden } from './chapters/night';
import { moonPools } from './chapters/pools';
import { rainGarden } from './chapters/rain';
import { windGarden } from './chapters/wind';

/**
 * The whole campaign. Each chapter is one place on the world map and lives in its own file.
 * A place comes after every place that opens it. Garden ids are what saved stars hang on: never change one.
 */
export const CHAPTERS: readonly Chapter[] = [
  firstSteps, courtyard,
  rainGarden, bellGarden, windGarden,
  nightGarden, catWalk, frostGarden,
  fireflyWood, moonPools,
  lilyPond, gateGarden,
  farIsland,
];

export const GARDENS: readonly GardenSpec[] = CHAPTERS.flatMap((c) => c.gardens);

export const gardenById = (id: string): GardenSpec | undefined => GARDENS.find((g) => g.id === id);
