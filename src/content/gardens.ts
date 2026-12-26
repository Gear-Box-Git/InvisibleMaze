import type { Chapter, GardenSpec } from '../core/spec';
import { courtyard } from './chapters/courtyard';
import { firstSteps } from './chapters/firstSteps';
import { nightGarden } from './chapters/night';
import { rainGarden } from './chapters/rain';

/** The whole campaign, in play order. Each chapter lives in its own file. */
export const CHAPTERS: readonly Chapter[] = [firstSteps, courtyard, rainGarden, nightGarden];

export const GARDENS: readonly GardenSpec[] = CHAPTERS.flatMap((c) => c.gardens);

export const gardenById = (id: string): GardenSpec | undefined => GARDENS.find((g) => g.id === id);

export function nextGarden(id: string): GardenSpec | undefined {
  const i = GARDENS.findIndex((g) => g.id === id);
  return i < 0 ? undefined : GARDENS[i + 1];
}
