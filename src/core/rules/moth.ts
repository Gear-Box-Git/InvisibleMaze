import type { Cell } from '../grid';
import type { Maze } from '../maze';
import { Rng } from '../rng';

/**
 * asleep  - wings folded, harmless
 * waking  - has seen a light, lifts off
 * flying  - straight over the walls to where the light was
 * landing - above that place, coming down
 * resting - landed on nobody, looks around, then falls asleep there
 * caught  - landed on the walker
 */
export type MothState = 'asleep' | 'waking' | 'flying' | 'landing' | 'resting' | 'caught';

export const MOTH = {
  waking: 0.6,
  landing: 0.6,
  resting: 1.4,
  /** It never starts to land sooner than this after a light, however near or already in the air. */
  notice: 1,
  /** Tiles per second, unless the garden says otherwise. */
  speed: 3,
  /** It lands on you within this many tiles of the light. Just under one, so the next tile is safe. */
  radius: 0.95,
};

/** The rules of the moth, in tiles. It sees lights only; bumps and steps mean nothing to it. */
export class Moth {
  state: MothState = 'asleep';
  /** Seconds in the current state. */
  time = 0;
  x: number;
  y: number;
  target: Cell | null = null;
  /** Seconds since the newest light. */
  private sinceLight = 0;

  constructor(readonly home: Cell, readonly speed = MOTH.speed) {
    this.x = home.x;
    this.y = home.y;
  }

  /** A light went up here. It always follows the newest one, also in mid-air. */
  see(x: number, y: number): void {
    if (this.state === 'caught') return;
    this.target = { x, y };
    this.sinceLight = 0;
    if (this.state === 'asleep' || this.state === 'resting') this.enter('waking');
    else if (this.state === 'landing') this.enter('flying');
  }

  /** Still on its way to a light. */
  get hunting(): boolean {
    return this.state === 'waking' || this.state === 'flying' || this.state === 'landing';
  }

  /** Seconds until it touches down, if no other light goes up. */
  get secondsLeft(): number {
    if (!this.target || !this.hunting) return Infinity;
    if (this.state === 'landing') return MOTH.landing - this.time;
    const flight = this.distance(this.target) / this.speed + (this.state === 'waking' ? MOTH.waking - this.time : 0);
    return Math.max(MOTH.notice - this.sinceLight, flight) + MOTH.landing;
  }

  /** Move on. Returns true at the moment it lands on the walker. */
  update(dt: number, walker: Cell): boolean {
    this.time += dt;
    this.sinceLight += dt;
    switch (this.state) {
      case 'waking':
        if (this.time >= MOTH.waking) this.enter('flying');
        break;
      case 'flying': {
        const t = this.target!;
        const d = this.distance(t);
        const k = d > 0 ? Math.min(1, (this.speed * dt) / d) : 1;
        this.x += (t.x - this.x) * k;
        this.y += (t.y - this.y) * k;
        if (k === 1 && this.sinceLight >= MOTH.notice) this.enter('landing');
        break;
      }
      case 'landing':
        if (this.time < MOTH.landing) break;
        this.target = null;
        if (this.distance(walker) < MOTH.radius) {
          this.enter('caught');
          return true;
        }
        this.enter('resting');
        break;
      case 'resting':
        if (this.time >= MOTH.resting) this.enter('asleep');
        break;
    }
    return false;
  }

  reset(): void {
    this.x = this.home.x;
    this.y = this.home.y;
    this.target = null;
    this.enter('asleep');
  }

  private distance(p: Cell): number {
    return Math.hypot(p.x - this.x, p.y - this.y);
  }

  private enter(state: MothState): void {
    this.state = state;
    this.time = 0;
  }
}

/**
 * Where the moth sleeps, as a tile centre: well away from the start and the door, and off the
 * shortest route where there is room. Same garden, same place.
 */
export function mothHome(maze: Maze, seed: number | string): Cell {
  const rng = new Rng(`${seed}/moth`);
  const route = new Set((maze.solve() ?? []).map((c) => maze.index(c)));
  const cells = Array.from({ length: maze.width * maze.height }, (_, i) => ({ x: i % maze.width, y: Math.floor(i / maze.width) }));
  const from = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
  const across = from(maze.start, maze.goal);
  const free = cells.filter((c) => maze.index(c) !== 0 && from(c, maze.goal) > 0);
  const far = free.filter((c) => from(c, maze.start) >= across * 0.45 && from(c, maze.goal) >= across * 0.25);
  const quiet = far.filter((c) => !route.has(maze.index(c)));
  // The border would cut into its wings.
  const roomy = quiet.filter((c) => c.x > 0 && c.y > 0 && c.x < maze.width - 1 && c.y < maze.height - 1);
  const pool = [roomy, quiet, far, free].find((p) => p.length)!;
  const c = rng.pick(pool);
  return { x: c.x + 0.5, y: c.y + 0.5 };
}
