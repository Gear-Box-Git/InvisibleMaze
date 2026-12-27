import type { Cell } from '../grid';
import { Rng } from '../rng';

export const FIREFLY = {
  /** It lights the walls this many tiles around. */
  radius: 1.45,
  /** Come this close and it joins you. */
  reach: 0.75,
  /** Seconds it stays with you. */
  stay: 7,
  /** Seconds before it can join you again. */
  rest: 5,
};

export interface Firefly {
  x: number;
  y: number;
  state: 'roaming' | 'following' | 'leaving';
  /** Seconds in this state. */
  time: number;
  /** Where on its round it is, in seconds. */
  clock: number;
  round: { x: number; y: number; w: number; h: number; speed: number; phase: number };
}

/** Fireflies drift round and round over the walls. Touch one and it flies with you for a while. */
export class Fireflies {
  readonly all: Firefly[];

  constructor(count: number, private width: number, private height: number, private seed: number | string) {
    this.all = this.make(count);
  }

  reset(): void {
    this.all.splice(0, this.all.length, ...this.make(this.all.length));
  }

  /** `walker` in tiles, or null while nobody can be joined. Returns the ones that joined just now. */
  update(dt: number, walker: Cell | null): Firefly[] {
    const joined: Firefly[] = [];
    this.all.forEach((f, i) => {
      f.time += dt;
      if (f.state !== 'following') f.clock += dt;
      const home = this.onRound(f);
      const near = !!walker && Math.hypot(f.x - walker.x, f.y - walker.y) < FIREFLY.reach;
      if (f.state === 'following') {
        if (!walker || f.time > FIREFLY.stay) this.enter(f, 'leaving');
        else {
          // Circles the walker's head.
          const a = f.time * 2.4 + i * 2;
          this.towards(f, { x: walker.x + Math.cos(a) * 0.32, y: walker.y + Math.sin(a) * 0.32 }, 9, dt);
        }
      } else if (near && (f.state === 'roaming' || f.time > FIREFLY.rest)) {
        this.enter(f, 'following');
        joined.push(f);
      } else if (f.state === 'leaving') {
        this.towards(f, home, 1.5, dt);
        if (f.time > FIREFLY.rest) this.enter(f, 'roaming');
      } else this.towards(f, home, 4, dt);
    });
    return joined;
  }

  private make(count: number): Firefly[] {
    const rng = new Rng(`${this.seed}/fireflies`);
    return Array.from({ length: count }, (_, i) => {
      // Each has its own stretch of the garden, and together they cover all of it.
      const wide = this.width >= this.height;
      const long = wide ? this.width : this.height;
      const across = wide ? this.height : this.width;
      const mid = (long * (i + 0.5)) / count;
      const reach = Math.max(0.9, long / count / 2 - 0.35);
      const side = Math.max(0.9, across / 2 - 0.8);
      const round = {
        x: wide ? mid : this.width / 2,
        y: wide ? this.height / 2 : mid,
        w: wide ? reach : side,
        h: wide ? side : reach,
        speed: rng.range(0.3, 0.42) * (rng.next() < 0.5 ? -1 : 1),
        phase: rng.range(0, Math.PI * 2),
      };
      const f: Firefly = { x: 0, y: 0, state: 'roaming', time: 0, clock: 0, round };
      Object.assign(f, this.onRound(f));
      return f;
    });
  }

  /** An oval that slowly breathes, so that the middle is lit too. */
  private onRound({ round: r, clock }: Firefly): Cell {
    const a = clock * r.speed + r.phase;
    const k = 0.62 + 0.38 * Math.cos(clock * 0.23);
    return { x: r.x + Math.cos(a) * r.w * k, y: r.y + Math.sin(a) * r.h * k };
  }

  private towards(f: Firefly, to: Cell, rate: number, dt: number): void {
    const k = 1 - Math.exp(-rate * dt);
    f.x += (to.x - f.x) * k;
    f.y += (to.y - f.y) * k;
  }

  private enter(f: Firefly, state: Firefly['state']): void {
    f.state = state;
    f.time = 0;
  }
}
