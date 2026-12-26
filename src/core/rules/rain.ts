import { type Dir, DIRS } from '../grid';
import { Rng } from '../rng';

/** How the rain behaves in one garden. Times in seconds. */
export interface RainOptions {
  /** Time a shower's front needs to cross the garden. */
  sweep: number;
  /** How long it rains on any one spot. */
  stay: number;
  /** Dry time between showers. Runs twice as fast while the walker stands still. */
  gap: number;
}

export const DEFAULT_RAIN: RainOptions = { sweep: 1.6, stay: 3, gap: 10 };

/** A shower can be seen coming this long before its first drop lands in the garden. */
export const LEAD = 1.2;
/** Rain swells and thins over this long at each spot. */
export const RAMP = 0.5;
const STANDING = 2;

export interface Shower {
  /** The way it travels. */
  dir: Dir;
  /** When its front reaches the garden's edge. */
  start: number;
}

/**
 * When and where it rains. Showers cross the garden one after another, each from another side.
 * The first comes at once, because without a flash it is the player's first look.
 */
export class Showers {
  time = 0;
  /** The shower that is coming, falling or last fell. */
  shower!: Shower;
  /** Showers so far, the current one included. */
  count = 0;
  private dry = 0;
  private wait = 0;
  private rng: Rng;

  constructor(readonly options: RainOptions, private width: number, private height: number, private seed: number | string) {
    this.rng = new Rng(`rain ${seed}`);
    this.next();
  }

  reset(): void {
    this.time = this.count = this.dry = 0;
    this.rng = new Rng(`rain ${this.seed}`);
    this.next();
  }

  get end(): number {
    return this.shower.start + this.options.sweep + this.options.stay;
  }

  /** Is rain landing somewhere in the garden? */
  get falling(): boolean {
    return this.time >= this.shower.start && this.time < this.end;
  }

  /** The walker stays put while it rains, and until the first shower has passed. */
  get holding(): boolean {
    return this.falling || (this.count === 1 && this.time < this.end);
  }

  update(dt: number, standing: boolean): void {
    this.time += dt;
    if (this.time < this.end) return;
    this.dry += dt * (standing ? STANDING : 1);
    if (this.dry >= this.wait) this.next();
  }

  /** How far along the shower's way a point lies: 0 at the edge it reaches first, 1 at the far edge. */
  along(x: number, y: number): number {
    const { x: kx, y: ky, k } = this.axis;
    return x * kx + y * ky + k;
  }

  /** `along` as a formula, x * axis.x + y * axis.y + axis.k, for the picture. */
  get axis(): { x: number; y: number; k: number } {
    switch (this.shower.dir) {
      case 'right':
        return { x: 1 / this.width, y: 0, k: 0 };
      case 'left':
        return { x: -1 / this.width, y: 0, k: 1 };
      case 'up':
        return { x: 0, y: 1 / this.height, k: 0 };
      case 'down':
        return { x: 0, y: -1 / this.height, k: 1 };
    }
  }

  /** How hard it rains at a point in tiles, 0..1. */
  level(x: number, y: number): number {
    const age = this.time - this.shower.start - this.along(x, y) * this.options.sweep;
    return ramp(age / RAMP) * ramp((this.options.stay - age) / RAMP);
  }

  private next(): void {
    const from = this.shower && this.count ? DIRS.filter((d) => d !== this.shower.dir) : DIRS;
    this.shower = { dir: this.rng.pick(from), start: this.time + LEAD };
    this.count++;
    this.dry = 0;
    this.wait = this.options.gap * this.rng.range(0.85, 1.15);
  }
}

const ramp = (v: number): number => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
