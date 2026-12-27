import type { Maze } from '../maze';
import { Rng } from '../rng';

/** A corner where tiles meet, on the grid lines: 0..width, 0..height. */
interface Corner {
  x: number;
  y: number;
}
interface Ledge {
  a: number;
  b: number;
  /** The garden's own border: only a way round, it shows nothing new. */
  border: boolean;
}

/** Longest walk without news before it rather jumps. */
const PATIENCE = 2;

/** A cat that walks along the tops of the walls, all of them in turn, and jumps where they don't connect. */
export class WallCat {
  /** Where it is, in tiles. */
  x = 0;
  y = 0;
  /** The way it looks, in tiles. */
  heading: Corner = { x: 1, y: 0 };
  /** 0..1 through a jump, or null while it walks. */
  leap: number | null = null;
  /** Walking on one of the hidden walls, not on the border. */
  onWall = false;
  /** Rounds in which it has shown every wall. */
  rounds = 0;

  private corners: Corner[] = [];
  private ledges: Ledge[] = [];
  private from = 0;
  private to = 0;
  private gone = 0;
  private length = 1;
  private plan: number[] = [];
  private shown = new Set<Ledge>();
  private rng: Rng;

  constructor(maze: Maze, readonly speed: number, private seed: number | string) {
    const { width, height } = maze;
    const id = (x: number, y: number) => y * (width + 1) + x;
    for (let y = 0; y <= height; y++) for (let x = 0; x <= width; x++) this.corners.push({ x, y });
    for (const r of maze.runs())
      for (let k = r.from; k < r.to; k++)
        this.ledges.push(r.axis === 'x' ? { a: id(k, r.at), b: id(k + 1, r.at), border: false } : { a: id(r.at, k), b: id(r.at, k + 1), border: false });
    for (let x = 0; x < width; x++) for (const y of [0, height]) this.ledges.push({ a: id(x, y), b: id(x + 1, y), border: true });
    for (let y = 0; y < height; y++) for (const x of [0, width]) this.ledges.push({ a: id(x, y), b: id(x, y + 1), border: true });
    this.rng = new Rng(`${seed}/cat`);
    this.begin();
  }

  reset(): void {
    this.rng = new Rng(`${this.seed}/cat`);
    this.begin();
  }

  /** Walls in the garden, counted in tiles. */
  get walls(): number {
    return this.ledges.filter((l) => !l.border).length;
  }

  update(dt: number): void {
    let left = dt * this.speed;
    // A jump is quicker than a walk of the same length.
    while (left > 0) {
      const pace = this.leap === null ? 1 : 1.7;
      const step = Math.min(left * pace, this.length - this.gone);
      this.gone += step;
      left -= step / pace;
      if (this.gone >= this.length - 1e-9) this.arrive();
    }
    const a = this.corners[this.from]!;
    const b = this.corners[this.to]!;
    const k = this.gone / this.length;
    this.x = a.x + (b.x - a.x) * k;
    this.y = a.y + (b.y - a.y) * k;
    if (this.leap !== null) this.leap = k;
  }

  private begin(): void {
    this.shown.clear();
    this.plan = [];
    this.rounds = 0;
    const inner = this.ledges.filter((l) => !l.border);
    // Starts near the walker, where it is seen at once.
    const near = inner.map((l) => l.a).sort((p, q) => this.corners[p]!.x + this.corners[p]!.y - this.corners[q]!.x - this.corners[q]!.y);
    this.from = this.to = near[0] ?? 0;
    this.gone = this.length = 1;
    Object.assign(this, this.corners[this.to]);
    this.arrive();
  }

  private arrive(): void {
    this.from = this.to;
    if (!this.plan.length) this.choose();
    this.to = this.plan.shift() ?? this.from;
    const a = this.corners[this.from]!;
    const b = this.corners[this.to]!;
    const ledge = this.ledges.find((l) => (l.a === this.from && l.b === this.to) || (l.b === this.from && l.a === this.to));
    if (ledge) this.shown.add(ledge);
    this.onWall = !!ledge && !ledge.border;
    this.leap = ledge ? null : 0;
    this.gone = 0;
    this.length = Math.max(0.5, Math.hypot(b.x - a.x, b.y - a.y));
    if (this.to !== this.from) this.heading = { x: (b.x - a.x) / this.length, y: (b.y - a.y) / this.length };
  }

  /** The nearest wall not shown this round: a short walk if there is one, else a jump. */
  private choose(): void {
    const inner = this.ledges.filter((l) => !l.border);
    if (!inner.length) return;
    if (inner.every((l) => this.shown.has(l))) {
      this.shown.clear();
      this.rounds++;
    }
    const fresh = (l: Ledge) => !l.border && !this.shown.has(l);
    const seen = new Map<number, number | null>([[this.from, null]]);
    const queue: [corner: number, far: number][] = [[this.from, 0]];
    const back = (at: number): number[] => {
      const out: number[] = [];
      for (let c: number | null = at; c !== null && c !== this.from; c = seen.get(c) ?? null) out.unshift(c);
      return out;
    };
    for (const [at, far] of queue) {
      const here = this.ledges.filter((l) => l.a === at || l.b === at);
      const news = here.filter(fresh);
      if (news.length) {
        // Straight on if possible: turning on every corner looks nervous.
        const ahead = news.find((l) => {
          const o = this.corners[l.a === at ? l.b : l.a]!;
          const c = this.corners[at]!;
          return o.x - c.x === this.heading.x && o.y - c.y === this.heading.y;
        });
        const l = ahead ?? this.rng.pick(news);
        this.plan = [...back(at), l.a === at ? l.b : l.a];
        return;
      }
      if (far >= PATIENCE) continue;
      for (const l of here) {
        const n = l.a === at ? l.b : l.a;
        if (seen.has(n)) continue;
        seen.set(n, at);
        queue.push([n, far + 1]);
      }
    }
    const me = this.corners[this.from]!;
    const far = (c: number) => Math.hypot(this.corners[c]!.x - me.x, this.corners[c]!.y - me.y);
    const spots = inner.filter(fresh).flatMap((l) => [l.a, l.b]);
    this.plan = [spots.reduce((p, q) => (far(q) < far(p) ? q : p))];
  }
}
