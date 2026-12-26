import { describe, expect, it } from 'vitest';
import { LEAD, type RainOptions, Showers } from '../src/core/rules/rain';
import { GardenSession, TIMING } from '../src/core/session';
import type { GardenSpec } from '../src/core/spec';

const options: RainOptions = { sweep: 2, stay: 3, gap: 10 };
const make = (seed = 1) => new Showers(options, 8, 6, seed);
const run = (s: Showers, seconds: number, standing = false) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) s.update(1 / 60, standing);
};
/** Seconds from the end of the current shower to the first drop of the next. */
const dryTime = (standing: boolean) => {
  const s = make();
  run(s, LEAD + 5.1, standing);
  const end = s.end;
  while (!s.falling) s.update(1 / 60, standing);
  return s.time - end;
};

describe('showers', () => {
  it('rain on every tile in every shower, long enough to read it', () => {
    for (let seed = 0; seed < 12; seed++) {
      const s = make(seed);
      for (let round = 0; round < 3; round++) {
        const wet = new Array<number>(48).fill(0);
        while (!s.falling) s.update(1 / 60, true);
        while (s.falling) {
          for (let i = 0; i < 48; i++) wet[i]! += s.level((i % 8) + 0.5, Math.floor(i / 8) + 0.5) / 60;
          s.update(1 / 60, true);
        }
        expect(Math.min(...wet)).toBeGreaterThan(options.stay - 0.6);
      }
    }
  });

  it('hold the walker while it rains and before the first look, not in the dry', () => {
    const s = make();
    expect(s.holding).toBe(true);
    run(s, LEAD + 5.1);
    expect(s.holding).toBe(false);
    expect(s.level(4, 3)).toBe(0);
    while (s.count === 1) s.update(1 / 60, false);
    expect(s.holding).toBe(false); // seen coming, not here yet
    run(s, LEAD + 0.05);
    expect(s.holding).toBe(true);
  });

  it('come sooner to a walker who waits', () => {
    expect(dryTime(false)).toBeGreaterThan(8.5);
    expect(dryTime(true)).toBeLessThan(dryTime(false) - 3.5);
  });

  it('never come from the same side twice running, and repeat exactly after a reset', () => {
    const s = make(4);
    const dirs = () => {
      const out: string[] = [];
      while (out.length < 12) {
        if (s.count > out.length) out.push(s.shower.dir);
        s.update(1 / 30, true);
      }
      return out;
    };
    const first = dirs();
    first.forEach((d, i) => i && expect(d).not.toBe(first[i - 1]));
    s.reset();
    expect(dirs()).toEqual(first);
  });
});

describe('a held walker', () => {
  const spec: GardenSpec = { id: 't', name: 'T', seed: 3, width: 5, height: 5, flash: 0, lights: 1, theme: 'rain' };
  it('finishes the step under way, then stays, and pays nothing for trying', () => {
    const s = new GardenSession(spec);
    const go = (t: number) => { for (let i = 0; i < t * 60; i++) s.update(1 / 60); };
    go(TIMING.ready + 0.1);
    const [a, b] = s.maze.solve()!;
    const dir = b!.x > a!.x ? 'right' : 'up';
    let held = 0;
    s.events.on('held', () => held++);
    s.move(dir);
    s.held = true;
    go(0.5);
    expect(s.cell).toEqual(b);
    for (const d of ['up', 'right', 'down', 'left'] as const) s.move(d);
    go(0.5);
    expect(s).toMatchObject({ cell: b, steps: 1, bumps: 0 });
    expect(held).toBe(4);
    s.raiseLantern();
    expect(s.lightsLeft).toBe(0);
  });
});
