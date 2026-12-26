import { type Cell, DIRS, type Dir } from '../grid';
import type { GardenResult, GardenSession } from '../session';
import type { GardenSpec } from '../spec';

/** Radius of the lookout's circle of light, in tiles. Walls fade over its last 40 %. Never enough to see it all. */
export const lampRadius = (level: number): number => [1.8, 2.1, 2.3, 2.5][level] ?? 2.6;

/** Codes are said aloud, so no vowels (no accidental words) and no letters that get mixed up. */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 5;

export function makeCode(random: () => number): string {
  return Array.from({ length: CODE_LENGTH }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
}

/** What someone typed or a link carried, tidied up. Null when it can't be a code. */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

const LEVELS = [
  { name: 'First lamp', width: 4, height: 4, turns: 4, openness: 0.4 },
  { name: 'Two voices', width: 5, height: 5, turns: 6, openness: 0.35 },
  { name: 'Your other left', width: 6, height: 5, turns: 7, openness: 0.3 },
  { name: 'Long way round', width: 7, height: 6, turns: 8, openness: 0.3 },
  { name: 'Small light', width: 8, height: 6, turns: 9, openness: 0.25 },
  { name: 'Lookout', width: 9, height: 7, turns: 11, openness: 0.2 },
] as const;

/** The garden for this level. No flash and no lantern: the lookout is the walker's only light. */
export function lookoutSpec(level: number, seed: number): GardenSpec {
  const l = LEVELS[Math.min(level, LEVELS.length - 1)]!;
  return { ...l, id: `lookout-${level + 1}`, seed: `lookout-${level}-${seed}`, flash: 0, lights: 0, theme: 'night' };
}

export interface LookoutStars {
  door: boolean;
  noBump: boolean;
  /** Never stood on the same tile twice. */
  noDoubling: boolean;
}

export function lookoutStars(result: GardenResult, trail: readonly Cell[]): LookoutStars {
  const door = result.stars.door;
  return {
    door,
    noBump: result.stars.noBump,
    noDoubling: door && new Set(trail.map((c) => `${c.x},${c.y}`)).size === trail.length,
  };
}

// ---- What the two screens say to each other ----

export type Side = 'host' | 'guest';
export type Ask = 'again' | 'next' | 'swap' | 'restart';

/** `n` counts gardens started, so a late message about the last garden is ignored in this one. */
export type Message =
  | { t: 'start'; n: number; level: number; seed: number; walker: Side }
  /** The walker tried to go this way. */
  | { t: 'act'; n: number; dir: Dir }
  /** The walker began this garden again. */
  | { t: 'restart'; n: number }
  | { t: 'ask'; n: number; what: Ask };

/** Messages come from another machine: accept only what is exactly as expected. */
export function readMessage(raw: unknown): Message | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
  if (!count(m.n)) return null;
  const n = m.n;
  switch (m.t) {
    case 'start':
      return count(m.level) && count(m.seed) && (m.walker === 'host' || m.walker === 'guest')
        ? { t: 'start', n, level: m.level, seed: m.seed, walker: m.walker }
        : null;
    case 'act':
      return DIRS.includes(m.dir as Dir) ? { t: 'act', n, dir: m.dir as Dir } : null;
    case 'restart':
      return { t: 'restart', n };
    case 'ask':
      return ['again', 'next', 'swap', 'restart'].includes(m.what as string) ? { t: 'ask', n, what: m.what as Ask } : null;
    default:
      return null;
  }
}

/**
 * Repeats the walker's moves in the lookout's copy of the garden. Both copies follow the same rules
 * from the same spec, so sending each attempted direction is enough to keep them the same.
 */
export class Replay {
  private waiting: Dir[] = [];

  constructor(private session: GardenSession) {}

  act(dir: Dir): void {
    this.waiting.push(dir);
  }

  restart(): void {
    this.waiting = [];
    this.session.restart();
  }

  /** Call before the session's own update. Runs it faster while this screen is behind. */
  update(dt: number): void {
    this.feed();
    const behind = this.waiting.length;
    if (!behind) return;
    // A long backlog (this screen was in the background) is caught up in about a second.
    const extra = dt * Math.max(0.5, behind * 0.4);
    for (let t = extra; t > 1e-9; t -= 1 / 60) {
      this.session.update(Math.min(t, 1 / 60));
      this.feed();
    }
  }

  private feed(): void {
    if (this.waiting.length && this.session.canMove && !this.session.motionKind) this.session.move(this.waiting.shift()!);
  }
}
