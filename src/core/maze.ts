import { type Cell, DELTA, DIRS, type Dir, moved, sameCell } from './grid';
import { Rng } from './rng';

/**
 * A straight, unbroken piece of wall between tiles, in grid-line coordinates.
 * axis 'x': runs along x from `from` to `to`, on the line y = `at`.
 * axis 'y': runs along y from `from` to `to`, on the line x = `at`.
 */
export interface WallRun {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

export interface MazeOptions {
  seed: number | string;
  width: number;
  height: number;
  /**
   * How open the maze is, 0..1. 0 leaves exactly one route between any two tiles.
   * Higher values knock out walls at dead ends, which adds loops and forgives mistakes.
   */
  openness?: number;
  /** Wanted turns on the shortest route. The generator picks the closest of several tries. */
  turns?: number;
}

export class Maze {
  readonly start: Cell = { x: 0, y: 0 };
  readonly goal: Cell;
  /** wallRight[i]: wall between (x,y) and (x+1,y). wallUp[i]: wall between (x,y) and (x,y+1). */
  constructor(
    readonly width: number,
    readonly height: number,
    readonly wallRight: boolean[],
    readonly wallUp: boolean[],
  ) {
    this.goal = { x: width - 1, y: height - 1 };
  }

  index(c: Cell): number {
    return c.y * this.width + c.x;
  }

  inside(c: Cell): boolean {
    return c.x >= 0 && c.y >= 0 && c.x < this.width && c.y < this.height;
  }

  /** Is the way out of `c` in direction `d` shut, by an inner wall or by the garden's edge? */
  blocked(c: Cell, d: Dir): boolean {
    const n = moved(c, d);
    if (!this.inside(n)) return true;
    switch (d) {
      case 'right':
        return this.wallRight[this.index(c)]!;
      case 'left':
        return this.wallRight[this.index(n)]!;
      case 'up':
        return this.wallUp[this.index(c)]!;
      case 'down':
        return this.wallUp[this.index(n)]!;
    }
  }

  /** Put up or take away the inner wall on side `d` of `c`. Only while a garden is being made. */
  setWall(c: Cell, d: Dir, wall: boolean): void {
    const n = moved(c, d);
    if (d === 'right') this.wallRight[this.index(c)] = wall;
    else if (d === 'left') this.wallRight[this.index(n)] = wall;
    else if (d === 'up') this.wallUp[this.index(c)] = wall;
    else this.wallUp[this.index(n)] = wall;
  }

  copy(): Maze {
    return new Maze(this.width, this.height, [...this.wallRight], [...this.wallUp]);
  }

  isEdge(c: Cell, d: Dir): boolean {
    return !this.inside(moved(c, d));
  }

  /** Shortest route including both ends, or null when there is none. */
  solve(from: Cell = this.start, to: Cell = this.goal): Cell[] | null {
    const prev = new Map<number, Cell | null>([[this.index(from), null]]);
    const queue = [from];
    for (let head = 0; head < queue.length; head++) {
      const c = queue[head]!;
      if (sameCell(c, to)) {
        const path: Cell[] = [];
        for (let p: Cell | null = c; p; p = prev.get(this.index(p)) ?? null) path.push(p);
        return path.reverse();
      }
      for (const d of DIRS) {
        if (this.blocked(c, d)) continue;
        const n = moved(c, d);
        if (prev.has(this.index(n))) continue;
        prev.set(this.index(n), c);
        queue.push(n);
      }
    }
    return null;
  }

  /** Inner walls merged into the longest straight runs. */
  runs(): WallRun[] {
    const out: WallRun[] = [];
    for (let x = 0; x < this.width - 1; x++) {
      let from = -1;
      for (let y = 0; y <= this.height; y++) {
        const wall = y < this.height && this.wallRight[y * this.width + x]!;
        if (wall && from < 0) from = y;
        if (!wall && from >= 0) {
          out.push({ axis: 'y', at: x + 1, from, to: y });
          from = -1;
        }
      }
    }
    for (let y = 0; y < this.height - 1; y++) {
      let from = -1;
      for (let x = 0; x <= this.width; x++) {
        const wall = x < this.width && this.wallUp[y * this.width + x]!;
        if (wall && from < 0) from = x;
        if (!wall && from >= 0) {
          out.push({ axis: 'x', at: y + 1, from, to: x });
          from = -1;
        }
      }
    }
    return out;
  }

  /** The run of wall you touch when leaving `c` towards `d`, or null if nothing (or the edge) is there. */
  runAt(c: Cell, d: Dir): WallRun | null {
    if (this.isEdge(c, d) || !this.blocked(c, d)) return null;
    const alongY = DELTA[d].x !== 0;
    const at = alongY ? c.x + (d === 'right' ? 1 : 0) : c.y + (d === 'up' ? 1 : 0);
    const k = alongY ? c.y : c.x;
    return (
      this.runs().find((r) => r.axis === (alongY ? 'y' : 'x') && r.at === at && r.from <= k && k < r.to) ?? null
    );
  }
}

export function countTurns(path: readonly Cell[]): number {
  let turns = 0;
  for (let i = 2; i < path.length; i++) {
    const a = path[i - 2]!;
    const c = path[i]!;
    if (a.x !== c.x && a.y !== c.y) turns++;
  }
  return turns;
}

const TRIES = 60;
/** Longest welcome route, as a multiple of the shortest one an empty garden would allow. */
const LONGEST_ROUTE = 1.7;

/** Always returns a maze where every tile, and so the door, can be reached. */
export function generateMaze(opts: MazeOptions): Maze {
  const rng = new Rng(opts.seed);
  if (opts.width < 2 || opts.height < 2) throw new Error('A garden needs at least 2 x 2 tiles');
  let best: Maze | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const maze = carve(opts.width, opts.height, opts.openness ?? 0.3, rng);
    if (opts.turns === undefined) return maze;
    const path = maze.solve()!;
    // Prefer the wanted number of turns, but not by way of a tour of the whole garden.
    const tooLong = Math.max(0, path.length - 1 - LONGEST_ROUTE * (opts.width + opts.height - 2));
    const score = Math.abs(countTurns(path) - opts.turns) + tooLong;
    if (score < bestScore) {
      best = maze;
      bestScore = score;
      if (score === 0) break;
    }
  }
  return best!;
}

/** Depth-first carving gives every tile a route, then `openness` only ever removes walls. */
function carve(width: number, height: number, openness: number, rng: Rng): Maze {
  const n = width * height;
  const maze = new Maze(width, height, new Array<boolean>(n).fill(true), new Array<boolean>(n).fill(true));
  const open = (c: Cell, d: Dir) => maze.setWall(c, d, false);

  const seen = new Set<number>([0]);
  const stack: Cell[] = [{ x: 0, y: 0 }];
  while (stack.length) {
    const c = stack[stack.length - 1]!;
    const ways = DIRS.filter((d) => {
      const o = moved(c, d);
      return maze.inside(o) && !seen.has(maze.index(o));
    });
    if (!ways.length) {
      stack.pop();
      continue;
    }
    const d = rng.pick(ways);
    const o = moved(c, d);
    open(c, d);
    seen.add(maze.index(o));
    stack.push(o);
  }

  const cells = rng.shuffle(Array.from({ length: n }, (_, i): Cell => ({ x: i % width, y: Math.floor(i / width) })));
  for (const c of cells) {
    const shut = DIRS.filter((d) => maze.blocked(c, d) && !maze.isEdge(c, d));
    const exits = DIRS.filter((d) => !maze.blocked(c, d)).length;
    if (exits === 1 && shut.length && rng.next() < openness) open(c, rng.pick(shut));
  }
  return maze;
}
