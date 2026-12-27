/** Frames looked at together. */
const WINDOW = 45;
/** Seconds a frame may take before the picture counts as slow. */
const SLOW = 1 / 42;

/**
 * Finds how many pixels this device can draw smoothly. Tablets often have a very sharp screen and a modest graphics chip.
 * Starts at the best and goes down while frames are slow. If fewer pixels don't help, they were not the problem
 * (a 30 Hz screen, say), so the sharp picture comes back and stays.
 */
export class Sharpness {
  private levels: number[];
  private level = 0;
  private times: number[] = [];
  /** Seconds per frame when it first turned out slow. */
  private before = 0;
  /** The first frames after a change say nothing. */
  private skip = WINDOW;
  private done: boolean;

  constructor(best: number) {
    this.levels = [best, best * 0.72, best * 0.5].map((v) => Math.max(1, v)).filter((v, i, all) => v !== all[i - 1]);
    this.done = this.levels.length < 2;
  }

  /** Report how long a frame took. Returns the new pixel ratio when it should change. */
  frame(seconds: number): number | null {
    // A long gap is a hidden page, not a slow picture.
    if (this.done || seconds > 0.4) return null;
    if (this.skip > 0) {
      this.skip--;
      return null;
    }
    this.times.push(seconds);
    if (this.times.length < WINDOW) return null;
    const typical = this.times.sort((a, b) => a - b)[WINDOW >> 1]!;
    this.times = [];
    if (typical <= SLOW) return null;
    if (this.level < this.levels.length - 1) {
      this.before ||= typical;
      return this.go(this.level + 1);
    }
    this.done = true;
    return typical > this.before * 0.9 ? this.go(0) : null;
  }

  private go(level: number): number {
    this.level = level;
    this.skip = 15;
    return this.levels[level]!;
  }
}
