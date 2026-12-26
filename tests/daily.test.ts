import { describe, expect, it } from 'vitest';
import { DIRS, moved, sameCell } from '../src/core/grid';
import { countTurns, generateMaze } from '../src/core/maze';
import { dailyGarden, dayKey, dayName, dayOf, minutesToNext, shareText } from '../src/core/rules/daily';
import { GardenSession, TIMING } from '../src/core/session';
import { DailyLog } from '../src/daily/log';

const run = (s: GardenSession, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) s.update(1 / 60);
};
const walk = (s: GardenSession, n = Infinity) => {
  const path = s.maze.solve(s.cell)!;
  for (let i = 1; i < path.length && i <= n; i++) {
    s.move(DIRS.find((d) => sameCell(moved(path[i - 1]!, d), path[i]!))!);
    run(s, TIMING.step + 0.03);
  }
};
const spec = dailyGarden('2026-12-28');
const walking = () => {
  const s = new GardenSession(spec);
  run(s, TIMING.ready + spec.flash + 0.1);
  return s;
};

describe('daily garden', () => {
  it('goes by the calendar day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayName('2026-12-26')).toBe('Saturday 26 December');
    expect(minutesToNext(new Date(2026, 11, 31, 22, 30))).toBe(90);
    expect(dayOf(dailyGarden('2026-12-26').id)).toBe('2026-12-26');
    expect(dayOf('court-1')).toBeNull();
  });

  it('never changes for a given date', () => {
    const walls = generateMaze(dailyGarden('2026-12-26')).runs().map((r) => `${r.axis}${r.at}:${r.from}-${r.to}`).join(' ');
    expect(walls).toMatchSnapshot();
  });

  it('can be solved, differs, and asks about the wanted number of turns, every day for three years', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1096; i++) {
      const day = new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10);
      const g = dailyGarden(day);
      const maze = generateMaze(g);
      const path = maze.solve();
      expect(path, day).not.toBeNull();
      expect(Math.abs(countTurns(path!) - g.turns!), day).toBeLessThanOrEqual(2);
      seen.add(JSON.stringify(maze.runs()));
    }
    expect(seen.size).toBe(1096);
  });

  it('says how it went without giving the maze away', () => {
    const s = walking();
    walk(s);
    expect(shareText('2026-12-28', s.result(), 'https://x.test/?mode=daily')).toBe(
      `Invisible Maze, Monday 28 December\n★★★ ${s.steps} steps, no bumps, no lights\nhttps://x.test/?mode=daily`,
    );
  });
});

describe('one attempt', () => {
  it('cannot be started again, and being caught ends it', () => {
    const s = walking();
    walk(s, 2);
    s.restart();
    expect(s.steps).toBe(2);
    s.fail('moth');
    run(s, 5);
    expect(s).toMatchObject({ phase: 'caught', over: true, steps: 2 });
    expect(s.result().count).toBe(0);
  });

  it('goes on after a reload with the rest of the look', () => {
    const s = new GardenSession(spec);
    run(s, TIMING.ready + 2);
    const t = new GardenSession(spec);
    expect(t.resume(JSON.parse(JSON.stringify(s.save())))).toBe(true);
    run(t, TIMING.ready + 0.05);
    expect(t.phase).toBe('look');
    expect(t.lookLeft).toBeLessThan(1.1);
    run(t, 1.1);
    expect(t.phase).toBe('walk');
  });

  it('goes on after a reload from the same tile with the same counts', () => {
    const s = walking();
    walk(s, 3);
    s.raiseLantern();
    const wall = DIRS.find((d) => s.maze.runAt(s.cell, d));
    if (wall) s.move(wall);
    run(s, 1.1);
    const t = new GardenSession(spec);
    expect(t.resume(s.save())).toBe(true);
    expect(t).toMatchObject({ phase: 'walk', cell: s.cell, trail: s.trail, steps: 3, bumps: s.bumps, lightsLeft: 2 });
    walk(t);
    expect(t.phase).toBe('won');
  });

  it('left during the last step, still counts as the door reached', () => {
    const s = walking();
    walk(s, s.maze.solve()!.length - 2);
    const [a, b] = s.maze.solve(s.cell)!;
    s.move(DIRS.find((d) => sameCell(moved(a!, d), b!))!);
    expect(s.phase).toBe('walk');
    const t = new GardenSession(spec);
    t.resume(s.save());
    expect(t.phase).toBe('won');
  });

  it('refuses a walk through walls', () => {
    const t = new GardenSession(spec);
    expect(t.resume({ stage: 'walk', looked: 0, walked: 'dddd', bumps: 0, lightsLeft: 3, seconds: 0 })).toBe(false);
    expect(t).toMatchObject({ phase: 'ready', steps: 0 });
  });
});

describe('daily log', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  const a = { stage: 'walk', looked: 3, walked: 'u', bumps: 0, lightsLeft: 3, seconds: 1 } as const;

  it('remembers, and never replaces an attempt that has ended, also from another tab', () => {
    const st = store();
    const one = new DailyLog(st);
    const two = new DailyLog(st);
    one.put('2026-12-26', a);
    expect(two.begun('2026-12-26')).toBe(true);
    one.put('2026-12-26', { ...a, stage: 'won' });
    two.put('2026-12-26', a);
    expect(new DailyLog(st).ended('2026-12-26')).toBe(true);
  });

  it('lives with broken or missing storage', () => {
    expect(new DailyLog({ getItem: () => '{oops', setItem() {} }).get('2026-12-26')).toBeUndefined();
    const none = new DailyLog({ getItem: () => null, setItem() { throw new Error('full'); } });
    none.put('2026-12-26', a);
    expect(none.begun('2026-12-26')).toBe(true);
  });
});
