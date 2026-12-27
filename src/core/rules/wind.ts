import { type Cell, type Dir, DIRS, OPPOSITE } from '../grid';
import type { Maze } from '../maze';
import { Rng } from '../rng';

export interface WindOptions {
  /** Seconds of quiet between gusts. */
  calm: number;
  /** Tiles a gust pushes a walker who has no shelter. */
  force: number;
  /** Where it may blow to. One is picked for each gust. */
  ways: readonly Dir[];
}

export const DEFAULT_WIND: WindOptions = { calm: 6, force: 1, ways: DIRS };

/** Leaves stir this long before the push, to walk to shelter in. */
export const STIR = 1.4;
/** Seconds between one push and the next in the same gust. */
const PULSE = 0.3;
const AFTER = 0.35;

/** When the wind blows, and where to. Same garden, same wind. */
export class Wind {
  /** Seconds since the leaves began to stir for the current gust. Negative while it is calm. */
  time: number;
  dir: Dir;
  /** Gusts that have begun to stir. */
  count = 0;
  readonly options: WindOptions;
  private pushed = 0;
  private rng: Rng;

  constructor(options: Partial<WindOptions>, private seed: number | string) {
    this.options = { ...DEFAULT_WIND, ...options };
    this.rng = new Rng(`${seed}/wind`);
    this.dir = this.rng.pick(this.options.ways);
    this.time = -this.options.calm * 0.6;
  }

  reset(): void {
    this.rng = new Rng(`${this.seed}/wind`);
    this.dir = this.rng.pick(this.options.ways);
    this.time = -this.options.calm * 0.6;
    this.count = this.pushed = 0;
  }

  get stirring(): boolean {
    return this.time >= 0 && this.time < STIR;
  }

  /** The gust itself. Nobody can walk against it. */
  get blowing(): boolean {
    return this.time >= STIR && this.time < this.end;
  }

  get end(): number {
    return STIR + this.options.force * PULSE + AFTER;
  }

  /** Returns true at each moment the wind pushes. */
  update(dt: number): boolean {
    const was = this.time;
    this.time += dt;
    if (was < 0 && this.time >= 0) this.count++;
    if (this.time >= this.end) {
      this.time = -this.options.calm * this.rng.range(0.85, 1.15);
      this.pushed = 0;
      this.dir = this.rng.pick(this.options.ways);
      return false;
    }
    if (this.pushed < this.options.force && this.time >= STIR + this.pushed * PULSE) {
      this.pushed++;
      return true;
    }
    return false;
  }
}

/** A hidden wall right behind you, on the side the wind comes from, keeps it off. The low border does not. */
export const sheltered = (maze: Maze, c: Cell, wind: Dir): boolean => maze.runAt(c, OPPOSITE[wind]) !== null;
