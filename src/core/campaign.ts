import type { Stars } from './session';
import type { Chapter, GardenSpec } from './spec';

/** Finishing a garden opens this many after it, so one hard garden never stops the game. As many are open from the start. */
export const OPENS = 2;
/** Gardens to finish in a place before the ways on from it open. */
export const NEEDED = 2;

type Finished = (id: string) => boolean;

export const chapterOf = (chapters: readonly Chapter[], id: string): Chapter | undefined =>
  chapters.find((c) => c.gardens.some((g) => g.id === id));

export const countDone = (c: Chapter, finished: Finished): number => c.gardens.filter((g) => finished(g.id)).length;

const passed = (c: Chapter | undefined, finished: Finished): boolean => !!c && countDone(c, finished) >= Math.min(NEEDED, c.gardens.length);

/** May the walker go to this place? A place where a garden was ever finished stays open. */
export function isPlaceOpen(chapters: readonly Chapter[], finished: Finished, chapter: Chapter): boolean {
  if (countDone(chapter, finished)) return true;
  if (chapter.last) return chapters.every((c) => c === chapter || passed(c, finished));
  return !chapter.after || chapter.after.some((id) => passed(chapters.find((c) => c.id === id), finished));
}

export function isOpen(chapters: readonly Chapter[], finished: Finished, id: string): boolean {
  const c = chapterOf(chapters, id);
  if (!c || !isPlaceOpen(chapters, finished, c)) return false;
  const i = c.gardens.findIndex((g) => g.id === id);
  return i < OPENS || c.gardens.slice(i - OPENS, i + 1).some((g) => finished(g.id));
}

/**
 * The garden to offer first: the one played last if it is unfinished, else the next unfinished one in the
 * same place, else one in the next open place. Undefined when every garden is finished.
 */
export function upNext(chapters: readonly Chapter[], finished: Finished, last?: string): GardenSpec | undefined {
  const at = Math.max(0, chapters.findIndex((c) => c.gardens.some((g) => g.id === last)));
  for (const c of [...chapters.slice(at), ...chapters.slice(0, at)]) {
    const from = Math.max(0, c.gardens.findIndex((g) => g.id === last));
    const next = [...c.gardens.slice(from), ...c.gardens.slice(0, from)].find((g) => !finished(g.id) && isOpen(chapters, finished, g.id));
    if (next) return next;
  }
  return undefined;
}

/** The earliest garden in the same place whose finish opens this one. */
export function opener(chapter: Chapter, id: string): GardenSpec | undefined {
  const i = chapter.gardens.findIndex((g) => g.id === id);
  return i >= OPENS ? chapter.gardens[i - OPENS] : undefined;
}

/** How to get into a closed place, in words. */
export function wayIn(chapters: readonly Chapter[], finished: Finished, chapter: Chapter): string {
  if (chapter.last) {
    const left = chapters.filter((c) => c !== chapter && !passed(c, finished)).length;
    return `Finish ${NEEDED} gardens in every other place to come here. ${left} ${left === 1 ? 'place' : 'places'} to go.`;
  }
  const names = (chapter.after ?? []).map((id) => chapters.find((c) => c.id === id)?.name).filter(Boolean);
  return `Finish ${NEEDED} gardens in ${names.join(' or ')} to come here.`;
}

export const countStars = (s: Stars): number => Number(s.door) + Number(s.noBump) + Number(s.noLantern);
