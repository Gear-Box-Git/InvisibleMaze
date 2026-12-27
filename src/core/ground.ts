import { type Cell, DIRS, type Dir, moved, OPPOSITE, sameCell } from './grid';
import { countTurns, type Maze, type WallRun } from './maze';
import { Rng } from './rng';

/** What a garden's tiles may do. All of it can be seen at any time; only walls and gates are hidden. */
export interface GroundOptions {
  /** Part of the tiles that are ice, 0..1. You slide until a wall or a dry tile stops you. */
  ice?: number;
  /** Pairs of moon pools. Each pair is the only way across to the next part of the garden. */
  pools?: number;
  /** Glass gates across the way. Stepping on a turning stone opens the shut ones and shuts the open ones. */
  gates?: number;
  /** Part of the tiles that are lily pads, 0..1. A pad sinks once you leave it. Not with ice, gates or bells. */
  pads?: number;
  /** Bells to ring before the door wakes. */
  bells?: number;
}

/** A gate stands on side `dir` of `cell`. It is shut while the phase equals its group. */
export interface Gate {
  cell: Cell;
  dir: 'right' | 'up';
  group: 0 | 1;
}

interface State {
  cell: Cell;
  phase: 0 | 1;
  /** One bit for each bell. */
  rung: number;
}

const TRIES = 120;

/**
 * The tiles of one garden and what they do. Made from the maze and the garden's seed, so the same
 * garden is always the same. Whatever you do in it, the door stays within reach; only lily pads
 * can cut you off, and then the garden starts again.
 */
export class Ground {
  readonly maze: Maze;
  readonly ice = new Set<number>();
  readonly pads = new Set<number>();
  readonly pools: (readonly [Cell, Cell])[] = [];
  readonly stones: Cell[] = [];
  readonly gates: Gate[] = [];
  readonly bells: Cell[] = [];

  /** Changes while playing. */
  phase: 0 | 1 = 0;
  rung = 0;
  readonly sunk = new Set<number>();

  /** Special tiles, so that no tile gets two jobs. */
  private taken = new Set<number>();

  constructor(maze: Maze, options: GroundOptions & { seed: number | string }) {
    this.maze = maze;
    const { ice, pools, gates, pads, bells } = options;
    if (!ice && !pools && !gates && !pads && !bells) return;
    if (pads && (ice || gates || bells)) throw new Error('Lily pads do not go with ice, gates or bells');
    this.maze = maze.copy();
    const plain = maze.copy();
    const rng = new Rng(`${options.seed}/ground`);
    let best: (() => void) | null = null;
    let bestScore = -1;
    for (let i = 0; i < TRIES; i++) {
      this.clear(plain);
      if (!this.lay(options, rng) || !this.neverStuck()) continue;
      const score = this.usefulness(options);
      if (score <= bestScore) continue;
      best = this.keep();
      bestScore = score;
      if (score >= 1) break;
    }
    // Every combination asked for so far works out. If one never does, plain tiles are always safe.
    if (best) best();
    else this.clear(plain);
  }

  // ---- Playing ----

  reset(): void {
    this.phase = 0;
    this.rung = 0;
    this.sunk.clear();
  }

  isIce(c: Cell): boolean {
    return this.ice.has(this.maze.index(c));
  }

  get bellsLeft(): number {
    return this.bells.filter((_, i) => !(this.rung & (1 << i))).length;
  }

  /** Will the door let you through? */
  get awake(): boolean {
    return this.bellsLeft === 0;
  }

  /** Can't leave `c` this way: a wall, the border, a shut gate or a sunken pad. */
  shut(c: Cell, d: Dir, phase = this.phase): boolean {
    return this.maze.blocked(c, d) || this.gateAt(c, d)?.group === phase || this.sunk.has(this.maze.index(moved(c, d)));
  }

  /** The hidden wall or gate in the way, or null when nothing is or it can be seen. */
  runAt(c: Cell, d: Dir): WallRun | null {
    const gate = this.gateAt(c, d);
    return gate?.group === this.phase ? gateRun(gate) : this.maze.runAt(c, d);
  }

  gateAt(c: Cell, d: Dir): Gate | undefined {
    if (!this.gates.length) return undefined;
    const back = d === 'left' || d === 'down';
    const cell = back ? moved(c, d) : c;
    const dir = back ? OPPOSITE[d] : d;
    return this.gates.find((g) => g.dir === dir && sameCell(g.cell, cell));
  }

  /** The other end when `c` is a pool. */
  twin(c: Cell): Cell | undefined {
    for (const [a, b] of this.pools) {
      if (sameCell(a, c)) return b;
      if (sameCell(b, c)) return a;
    }
    return undefined;
  }

  /** The walker stepped onto `c`. */
  land(c: Cell): { bell: boolean; swapped: boolean; twin?: Cell } {
    const was = { cell: c, phase: this.phase, rung: this.rung };
    const now = this.touch(was);
    this.phase = now.phase;
    this.rung = now.rung;
    return { bell: now.rung !== was.rung, swapped: now.phase !== was.phase, twin: this.twin(c) };
  }

  /** The walker stepped off `c`. True when it was a pad, which now sinks. */
  leave(c: Cell): boolean {
    const i = this.maze.index(c);
    if (!this.pads.has(i) || this.sunk.has(i)) return false;
    this.sunk.add(i);
    return true;
  }

  // ---- Finding the way ----

  /** Directions to press for a shortest way from `from` to the open door, as things stand now. Null when there is none. */
  solve(from: Cell = this.maze.start): Dir[] | null {
    const start: State = { cell: from, phase: this.phase, rung: this.rung };
    if (this.isEnd(start)) return [];
    const seen = new Map<number, { before: number; dir: Dir } | null>([[this.key(start), null]]);
    const queue = [start];
    for (const s of queue)
      for (const dir of DIRS) {
        const n = this.press(s, dir);
        if (!n || seen.has(this.key(n))) continue;
        seen.set(this.key(n), { before: this.key(s), dir });
        if (this.isEnd(n)) {
          const out: Dir[] = [];
          for (let k = seen.get(this.key(n)); k; k = seen.get(k.before)) out.push(k.dir);
          return out.reverse();
        }
        queue.push(n);
      }
    return null;
  }

  /** The tiles that a list of presses leads over, from the start of the garden. For tools, tests and tuning. */
  trace(presses: readonly Dir[]): Cell[] {
    const out = [this.maze.start];
    let s: State = { cell: this.maze.start, phase: 0, rung: 0 };
    for (const d of presses) s = this.press(s, d, (c) => out.push(c)) ?? s;
    return out;
  }

  /** From every state a player can get into, the door can still be reached. Pads are not counted. */
  neverStuck(): boolean {
    const start: State = { cell: this.maze.start, phase: 0, rung: 0 };
    const into = new Map<number, number[]>([[this.key(start), []]]);
    const ends: number[] = [];
    const queue = [start];
    for (const s of queue)
      for (const dir of DIRS) {
        const n = this.press(s, dir);
        if (!n) continue;
        const k = this.key(n);
        const known = into.get(k);
        if (known) known.push(this.key(s));
        else {
          into.set(k, [this.key(s)]);
          // The garden is over there, so nothing leads on from it.
          if (this.isEnd(n)) ends.push(k);
          else queue.push(n);
        }
      }
    const good = new Set(ends);
    for (const k of good) for (const b of into.get(k)!) good.add(b);
    return good.size === into.size;
  }

  /** Everything that follows from one press: a step, a slide, a dive. Null when nothing moves. */
  private press(s: State, dir: Dir, visit?: (c: Cell) => void): State | null {
    if (this.shut(s.cell, dir, s.phase)) return null;
    let now = s;
    do {
      now = this.touch({ ...now, cell: moved(now.cell, dir) });
      visit?.(now.cell);
    } while (this.isIce(now.cell) && !this.shut(now.cell, dir, now.phase));
    const twin = this.twin(now.cell);
    if (twin) visit?.(twin);
    return twin ? { ...now, cell: twin } : now;
  }

  private touch(s: State): State {
    const bell = this.bells.findIndex((b) => sameCell(b, s.cell));
    const stone = this.stones.some((b) => sameCell(b, s.cell));
    return { cell: s.cell, phase: stone ? (s.phase ? 0 : 1) : s.phase, rung: bell < 0 ? s.rung : s.rung | (1 << bell) };
  }

  private isEnd(s: State): boolean {
    return sameCell(s.cell, this.maze.goal) && s.rung === (1 << this.bells.length) - 1;
  }

  private key(s: State): number {
    return (this.maze.index(s.cell) * 2 + s.phase) * 256 + s.rung;
  }

  // ---- Making ----

  private clear(plain: Maze): void {
    plain.wallRight.forEach((w, i) => (this.maze.wallRight[i] = w));
    plain.wallUp.forEach((w, i) => (this.maze.wallUp[i] = w));
    for (const s of [this.ice, this.pads, this.taken]) s.clear();
    for (const a of [this.pools, this.stones, this.gates, this.bells]) a.length = 0;
    this.taken.add(this.maze.index(this.maze.start)).add(this.maze.index(this.maze.goal));
  }

  /** Remember this layout. Call the result to bring it back. */
  private keep(): () => void {
    const maze = this.maze.copy();
    const { ice, pads, pools, stones, gates, bells } = this;
    const was = { ice: [...ice], pads: [...pads], pools: [...pools], stones: [...stones], gates: [...gates], bells: [...bells] };
    return () => {
      this.clear(maze);
      was.ice.forEach((i) => ice.add(i));
      was.pads.forEach((i) => pads.add(i));
      pools.push(...was.pools);
      stones.push(...was.stones);
      gates.push(...was.gates);
      bells.push(...was.bells);
    };
  }

  private lay({ ice = 0, pools = 0, gates = 0, pads = 0, bells = 0 }: GroundOptions, rng: Rng): boolean {
    const { maze } = this;
    if (pools + gates) {
      const parts = this.split(pools + gates, rng);
      if (!parts) return false;
      parts.cuts.forEach(({ cell, dir }, i) => {
        const free = (part: number) => parts.regions[part]!.filter((c) => !this.taken.has(maze.index(c)));
        if (i < pools) {
          maze.setWall(cell, dir, true);
          const a = this.take(free(i), rng);
          const b = this.take(free(i + 1), rng);
          if (a && b) this.pools.push([a, b]);
        } else {
          const back = dir === 'left' || dir === 'down';
          this.gates.push({ cell: back ? moved(cell, dir) : cell, dir: (back ? OPPOSITE[dir] : dir) as Gate['dir'], group: (i - pools) % 2 ? 1 : 0 });
          // Not right in front of the gate, where you would step on it without choosing to.
          const stone = this.take(free(i).filter((c) => !sameCell(c, cell)), rng);
          if (stone) this.stones.push(stone);
        }
      });
      if (this.pools.length < pools || this.stones.length < gates) return false;
    }
    const cells = Array.from({ length: maze.width * maze.height }, (_, i): Cell => ({ x: i % maze.width, y: Math.floor(i / maze.width) }));
    for (let i = 0; i < bells; i++) {
      // Far from the start, the door and each other, so they have to be fetched.
      const others = [maze.start, maze.goal, ...this.bells];
      const room = (c: Cell) => Math.min(...others.map((o) => Math.hypot(o.x - c.x, o.y - c.y)));
      const free = cells.filter((c) => !this.taken.has(maze.index(c))).sort((a, b) => room(b) - room(a));
      const bell = this.take(free.slice(0, Math.max(3, Math.round(free.length * 0.25))), rng);
      if (!bell) return false;
      this.bells.push(bell);
    }
    if (ice) {
      const want = Math.round(ice * cells.length);
      // Patches rather than single tiles, so that slides are longer than one tile.
      while (this.ice.size < want) {
        const free = cells.filter((c) => !this.taken.has(maze.index(c)));
        if (!free.length) break;
        const edge = free.filter((c) => DIRS.some((d) => maze.inside(moved(c, d)) && this.isIce(moved(c, d))));
        const c = this.take(edge.length && rng.next() < 0.8 ? edge : free, rng)!;
        this.ice.add(maze.index(c));
      }
    }
    for (const c of cells) if (pads && !this.taken.has(maze.index(c)) && rng.next() < pads) this.pads.add(maze.index(c));
    return true;
  }

  private take(from: readonly Cell[], rng: Rng): Cell | undefined {
    if (!from.length) return undefined;
    const c = rng.pick(from);
    this.taken.add(this.maze.index(c));
    return c;
  }

  /**
   * Divide the garden into parts along the way to the door, each part whole in itself, with a single
   * opening from each to the next. Returns those openings, seen from the nearer part.
   */
  private split(cuts: number, rng: Rng): { regions: Cell[][]; cuts: { cell: Cell; dir: Dir }[] } | null {
    const { maze } = this;
    const parent = new Map<number, { cell: Cell; dir: Dir } | null>([[0, null]]);
    const order = [maze.start];
    for (const c of order)
      for (const d of DIRS) {
        const n = moved(c, d);
        if (maze.blocked(c, d) || parent.has(maze.index(n))) continue;
        parent.set(maze.index(n), { cell: c, dir: d });
        order.push(n);
      }
    const route = [maze.goal];
    for (let p = parent.get(maze.index(maze.goal)); p; p = parent.get(maze.index(p.cell))) route.unshift(p.cell);

    const at: number[] = [];
    for (let i = 1; i <= cuts; i++) at.push(Math.round((route.length * i) / (cuts + 1) + rng.range(-1.4, 1.4)));
    if (at.some((v, i) => v < 2 || v > route.length - 2 || (i && v - at[i - 1]! < 2))) return null;
    const heads = at.map((v) => maze.index(route[v]!));
    // A tile belongs to the last cut on its own way back to the start.
    const part = new Map<number, number>();
    for (const c of order) {
      const i = maze.index(c);
      const p = parent.get(i);
      part.set(i, heads.includes(i) ? heads.indexOf(i) + 1 : p ? part.get(maze.index(p.cell))! : 0);
    }
    const regions = Array.from({ length: cuts + 1 }, (_, k) => order.filter((c) => part.get(maze.index(c)) === k));
    if (regions.some((r) => r.length < 4)) return null;
    const openings = heads.map((h) => parent.get(h)!);
    for (const c of order)
      for (const d of ['right', 'up'] as const) {
        const n = moved(c, d);
        if (maze.blocked(c, d) || part.get(maze.index(c)) === part.get(maze.index(n))) continue;
        if (!openings.some((o) => (sameCell(o.cell, c) && o.dir === d) || (sameCell(o.cell, n) && o.dir === OPPOSITE[d]))) maze.setWall(c, d, true);
      }
    return { regions, cuts: openings };
  }

  /** 0..1: does the best way really use what the garden is about? */
  private usefulness({ ice, pools = 0, gates = 0, turns }: GroundOptions & { turns?: number }): number {
    const way = this.solve();
    if (!way) return -1;
    const over = this.trace(way);
    let score = 1;
    if (ice) {
      const slid = over.filter((c) => this.isIce(c)).length;
      score = Math.min(1, slid / Math.max(3, this.ice.size * 0.35)) * (countTurns(over) >= 3 ? 1 : 0.5);
    }
    // Pools and gates are always on the way. Prefer a way that is not a tour of the whole garden.
    if (pools + gates || turns !== undefined) {
      const limit = (this.maze.width + this.maze.height) * (1.4 + 0.35 * (pools + gates + this.bells.length));
      if (over.length > limit) score *= limit / over.length;
    }
    return score;
  }
}

/** A gate as a piece of wall one tile long. */
export function gateRun({ cell, dir }: Gate): WallRun {
  return dir === 'right' ? { axis: 'y', at: cell.x + 1, from: cell.y, to: cell.y + 1 } : { axis: 'x', at: cell.y + 1, from: cell.x, to: cell.x + 1 };
}
