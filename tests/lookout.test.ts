import { describe, expect, it } from 'vitest';
import { DIRS, type Dir } from '../src/core/grid';
import { countTurns, generateMaze } from '../src/core/maze';
import { Rng } from '../src/core/rng';
import { lookoutSpec, lookoutStars, makeCode, readCode, readMessage, Replay } from '../src/core/rules/lookout';
import { GardenSession } from '../src/core/session';

const run = (s: GardenSession, seconds: number, before?: (dt: number) => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    before?.(1 / 60);
    s.update(1 / 60);
  }
};

describe('lookout codes', () => {
  it('makes codes that read back, however they are typed', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 200; i++) {
      const code = makeCode(() => rng.next());
      expect(readCode(code)).toBe(code);
      expect(readCode(` ${code.slice(0, 2).toLowerCase()}-${code.slice(2)} `)).toBe(code);
    }
  });
  it('refuses anything else', () => {
    for (const bad of ['', 'KTRP', 'KTRPXX', 'KTRPA', 'KTR1X', '<b>KT']) expect(readCode(bad)).toBeNull();
  });
});

describe('lookout gardens', () => {
  it('are always solvable and never show the walls', () => {
    for (let level = 0; level < 9; level++)
      for (let seed = 0; seed < 25; seed++) {
        const spec = lookoutSpec(level, seed);
        const path = generateMaze(spec).solve();
        expect(path).not.toBeNull();
        expect(countTurns(path!)).toBeGreaterThan(1);
        expect(spec.flash + spec.lights).toBe(0);
      }
  });

  it('takes the third star away for standing on a tile twice', () => {
    const result = { stars: { door: true, noBump: true, noLantern: true } } as never;
    const a = { x: 0, y: 0 };
    const b = { x: 1, y: 0 };
    expect(lookoutStars(result, [a, b]).noDoubling).toBe(true);
    expect(lookoutStars(result, [a, b, a]).noDoubling).toBe(false);
  });
});

describe('lookout messages', () => {
  it('lets through good ones only', () => {
    expect(readMessage({ t: 'act', n: 1, dir: 'up', extra: 1 })).toEqual({ t: 'act', n: 1, dir: 'up' });
    expect(readMessage({ t: 'start', n: 0, level: 2, seed: 9, walker: 'guest' })).not.toBeNull();
    for (const bad of [
      null, 'act', {}, { t: 'act', n: 1, dir: 'north' }, { t: 'act', dir: 'up' }, { t: 'start', n: 1, level: -1, seed: 1, walker: 'host' },
      { t: 'start', n: 1, level: 1, seed: 1.5, walker: 'host' }, { t: 'ask', n: 1, what: 'win' }, { t: 'other', n: 1 },
    ]) expect(readMessage(bad)).toBeNull();
  });
});

describe('replay on the lookout screen', () => {
  const pair = (seed: number) => {
    const spec = lookoutSpec(3, seed);
    const walker = new GardenSession(spec);
    const copy = new GardenSession(spec);
    const replay = new Replay(copy);
    const sent: Dir[] = [];
    for (const type of ['step', 'bump', 'edge'] as const) walker.events.on(type, ({ dir }) => sent.push(dir));
    return { walker, copy, replay, sent };
  };

  it('ends in the same place after any walk, even when everything arrives late and at once', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { walker, copy, replay, sent } = pair(seed);
      const rng = new Rng(seed);
      run(walker, 1.3);
      for (let i = 0; i < 60; i++) {
        walker.move(rng.pick(DIRS));
        run(walker, rng.range(0, 0.3));
      }
      run(walker, 1);
      sent.forEach((d) => replay.act(d));
      run(copy, 12, (dt) => replay.update(dt));
      expect(copy.trail).toEqual(walker.trail);
      expect(copy.bumps).toBe(walker.bumps);
      expect(copy.phase).toBe(walker.phase);
    }
  });

  it('keeps up with someone holding a key', () => {
    const { walker, copy, replay, sent } = pair(4);
    run(walker, 1.3);
    run(copy, 1.3);
    const path = walker.maze.solve()!;
    let i = 0;
    for (let f = 0; f < 60 * 20 && walker.phase !== 'won'; f++) {
      if (!walker.motionKind) {
        const a = path[i++]!;
        const b = path[i]!;
        walker.move(b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'up' : 'down');
      }
      while (sent.length) replay.act(sent.shift()!);
      replay.update(1 / 60);
      walker.update(1 / 60);
      copy.update(1 / 60);
      expect(walker.steps - copy.steps).toBeLessThanOrEqual(1);
    }
    expect(walker.phase).toBe('won');
    run(copy, 0.5, (dt) => replay.update(dt));
    expect(copy.phase).toBe('won');
  });

  it('forgets old moves when the walker starts again', () => {
    const { copy, replay } = pair(1);
    run(copy, 1.3);
    DIRS.forEach((d) => replay.act(d));
    replay.restart();
    run(copy, 3, (dt) => replay.update(dt));
    expect(copy.steps + copy.bumps).toBe(0);
    expect(copy.phase).toBe('walk');
  });
});
