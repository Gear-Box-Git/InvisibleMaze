import { type Cell, type Dir, DIRS, moved, sameCell } from '../grid';

/** How a walker who was caught is scared out of the garden. Seconds, unless it says otherwise. */
export const FLEE = {
  /** Something is on its head. */
  touch: 0.3,
  /** Jumps up in fright. */
  jump: 0.65,
  /** Tiles per second. Faster when the way is long, so that it never takes longer than `longestRun`. */
  pace: 7.5,
  longestRun: 1.6,
  /** Over the border and down to the landing. */
  hop: 0.45,
  /** Catches its breath out there. */
  rest: 0.4,
};

export type FleeStage = 'touch' | 'jump' | 'run' | 'hop' | 'rest';

/** From where the walker stands to the first tile, over its own prints but without the detours. */
export function wayBack(trail: readonly Cell[]): Cell[] {
  const way: Cell[] = [];
  for (const c of trail) {
    const seen = way.findIndex((w) => sameCell(w, c));
    if (seen >= 0) way.length = seen;
    way.push(c);
  }
  return way.reverse();
}

const runTime = (way: readonly Cell[]) => Math.min(FLEE.longestRun, (way.length - 1) / FLEE.pace);

export const fleeTime = (way: readonly Cell[]): number => FLEE.touch + FLEE.jump + runTime(way) + FLEE.hop + FLEE.rest;

/** Where a fleeing walker is after `t` seconds: the stage, how far through it (0..1), the place in tiles, and the way it runs. */
export function fleeAt(way: readonly Cell[], t: number): { stage: FleeStage; k: number; x: number; y: number; dir: Dir } {
  const run = runTime(way);
  const from = way[0]!;
  const end = way[way.length - 1]!;
  const at = (stage: FleeStage, k: number, c: Cell, dir: Dir = 'down') => ({ stage, k: Math.min(1, k), x: c.x + 0.5, y: c.y + 0.5, dir });
  if (t < FLEE.touch) return at('touch', t / FLEE.touch, from);
  t -= FLEE.touch;
  if (t < FLEE.jump) return at('jump', t / FLEE.jump, from);
  t -= FLEE.jump;
  if (t < run) {
    const d = (t / run) * (way.length - 1);
    const i = Math.min(way.length - 2, Math.floor(d));
    const a = way[i]!;
    const b = way[i + 1]!;
    return at('run', t / run, { x: a.x + (b.x - a.x) * (d - i), y: a.y + (b.y - a.y) * (d - i) }, DIRS.find((dir) => sameCell(moved(a, dir), b)) ?? 'down');
  }
  t -= run;
  if (t < FLEE.hop) return at('hop', t / FLEE.hop, end);
  return at('rest', (t - FLEE.hop) / FLEE.rest, end);
}
