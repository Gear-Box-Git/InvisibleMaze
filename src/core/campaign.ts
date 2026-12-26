import type { Stars } from './session';
import type { Chapter, GardenSpec } from './spec';

/** Finishing a garden opens this many after it, so one hard garden never stops the game. */
export const OPENS = 2;

type Finished = (id: string) => boolean;

export function isOpen(gardens: readonly GardenSpec[], finished: Finished, id: string): boolean {
  const i = gardens.findIndex((g) => g.id === id);
  if (i < 0) return false;
  return i === 0 || gardens.slice(Math.max(0, i - OPENS), i + 1).some((g) => finished(g.id));
}

/**
 * The garden to offer first: the one played last if it is unfinished, else the next unfinished one after it,
 * else one that was skipped. Undefined when every garden is finished.
 */
export function upNext(gardens: readonly GardenSpec[], finished: Finished, last?: string): GardenSpec | undefined {
  const from = Math.max(0, gardens.findIndex((g) => g.id === last));
  return [...gardens.slice(from), ...gardens.slice(0, from)].find((g) => !finished(g.id) && isOpen(gardens, finished, g.id));
}

/** The earliest garden whose finish opens this one: used to say how to get in. */
export function opener(gardens: readonly GardenSpec[], id: string): GardenSpec | undefined {
  const i = gardens.findIndex((g) => g.id === id);
  return i > 0 ? gardens[Math.max(0, i - OPENS)] : undefined;
}

export const chapterOf = (chapters: readonly Chapter[], id: string): Chapter | undefined =>
  chapters.find((c) => c.gardens.some((g) => g.id === id));

export const countStars = (s: Stars): number => Number(s.door) + Number(s.noBump) + Number(s.noLantern);
