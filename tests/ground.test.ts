import { describe, expect, it } from 'vitest';
import { GARDENS } from '../src/content/gardens';
import { type Dir, DIRS, moved, sameCell } from '../src/core/grid';
import { Ground, type GroundOptions } from '../src/core/ground';
import { generateMaze, Maze } from '../src/core/maze';
import { Rng } from '../src/core/rng';
import { GardenSession, TIMING } from '../src/core/session';
import type { GardenSpec } from '../src/core/spec';

const make = (o: GroundOptions, seed = 1, width = 7, height = 6) => new Ground(generateMaze({ seed, width, height, openness: 0.35, turns: 7 }), { ...o, seed });
const spec = (o: Partial<GardenSpec>): GardenSpec => ({ id: 't', name: 'T', seed: 5, width: 7, height: 6, openness: 0.35, turns: 7, flash: 0, lights: 1, theme: 'day', ...o });
const run = (s: GardenSession, seconds: number) => { for (let i = 0; i < seconds * 60; i++) s.update(1 / 60); };
const begin = (o: Partial<GardenSpec>) => {
  const s = new GardenSession(spec(o));
  run(s, TIMING.ready + 0.1);
  return s;
};
/** One press, and everything that follows from it. */
const press = (s: GardenSession, dir: Dir) => {
  s.move(dir);
  do s.update(1 / 60); while (s.motionKind);
};
/** A garden without inner walls, to put things in by hand. */
const bare = (width: number, height: number) => new Ground(new Maze(width, height, new Array<boolean>(width * height).fill(false), new Array<boolean>(width * height).fill(false)), { seed: 1 });

const KINDS: [string, GroundOptions][] = [
  ['ice', { ice: 0.4 }], ['pools', { pools: 2 }], ['gates', { gates: 2 }], ['bells', { bells: 3 }], ['pads', { pads: 0.6 }], ['everything at once', { ice: 0.2, pools: 1, gates: 1, bells: 2 }],
];

describe('special tiles', () => {
  it.each(KINDS)('%s: no garden has a dead end you cannot leave, over 60 seeds', (_, o) => {
    let made = 0;
    for (let seed = 0; seed < 60; seed++) {
      const g = make(o, seed);
      expect(g.neverStuck()).toBe(true);
      expect(g.solve()).not.toBeNull();
      if (g.ice.size || g.pools.length || g.gates.length || g.bells.length || g.pads.size) made++;
    }
    expect(made).toBeGreaterThan(55);
  });

  it('give no tile two jobs, and leave the first and last tile plain', () => {
    for (let seed = 0; seed < 40; seed++) {
      const g = make({ ice: 0.2, pools: 1, gates: 1, bells: 2 }, seed);
      const { maze } = g;
      const all = [...g.ice, ...[...g.pools.flat(), ...g.stones, ...g.bells].map((c) => maze.index(c)), maze.index(maze.start), maze.index(maze.goal)];
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('are the same every time, and leave plain gardens as they were', () => {
    expect(make({ ice: 0.4, bells: 2 }, 9)).toEqual(make({ ice: 0.4, bells: 2 }, 9));
    const maze = generateMaze({ seed: 3, width: 6, height: 5 });
    const g = new Ground(maze, { seed: 3 });
    expect(g.maze).toBe(maze);
    expect(g.awake).toBe(true);
  });

  it('pools and gates are the only way across', () => {
    for (let seed = 0; seed < 30; seed++) {
      const p = make({ pools: 2 }, seed);
      if (p.pools.length) expect(p.maze.solve()).toBeNull();
      const g = make({ gates: 2 }, seed);
      const way = g.trace(g.solve()!);
      expect(g.stones.some((s) => way.some((c) => sameCell(c, s)))).toBe(true);
    }
  });

  it('refuse to mix lily pads with things that need a way back', () => {
    expect(() => make({ pads: 0.5, bells: 1 })).toThrow();
  });
});

describe('campaign gardens', () => {
  it.each(GARDENS.map((g) => [g.id, g] as const))('%s has all it asks for, and can be walked to the door without a bump', (_, g) => {
    const s = new GardenSession({ ...g, flash: 0 });
    const { ground } = s;
    expect(ground.pools).toHaveLength(g.pools ?? 0);
    expect(ground.gates).toHaveLength(g.gates ?? 0);
    expect(ground.bells).toHaveLength(g.bells ?? 0);
    expect(ground.ice.size > 0).toBe(!!g.ice);
    expect(ground.pads.size > 0).toBe(!!g.pads);
    expect(ground.neverStuck()).toBe(true);
    run(s, TIMING.ready + 0.1);
    for (const dir of s.route()!) press(s, dir);
    expect(s.phase).toBe('won');
    expect(s.result()).toMatchObject({ count: 3, bumps: 0 });
  });

  it.each(GARDENS.filter((g) => !g.pads).map((g) => [g.id, g] as const))('%s: after wandering at random the door is still in reach', (_, g) => {
    const s = new GardenSession({ ...g, flash: 0 });
    const rng = new Rng(1);
    run(s, TIMING.ready + 0.1);
    for (let i = 0; i < 150 && s.phase === 'walk'; i++) {
      press(s, rng.pick(DIRS));
      if (s.phase === 'walk') expect(s.route()).not.toBeNull();
    }
  });
});

describe('walking on them', () => {
  it('ice carries you on until a wall stops you, for one step and no bump', () => {
    const s = begin({ ice: 0.4 });
    Object.assign(s, { maze: bare(5, 2).maze, ground: bare(5, 2) });
    [1, 2, 3].forEach((i) => s.ground.ice.add(i));
    const rang: unknown[] = [];
    s.events.on('slidInto', (e) => rang.push(e));
    s.ground.maze.setWall({ x: 3, y: 0 }, 'right', true);
    press(s, 'right');
    expect(s).toMatchObject({ cell: { x: 3, y: 0 }, steps: 1, bumps: 0 });
    expect(rang).toHaveLength(1);
    // From a standstill the same wall does count.
    press(s, 'right');
    expect(s.bumps).toBe(1);
    press(s, 'up');
    press(s, 'down');
    press(s, 'left');
    expect(s.cell).toEqual({ x: 0, y: 0 });
  });

  it('a pool brings you to its twin, once', () => {
    const s = begin({ pools: 1 });
    const [a, b] = s.ground.pools[0]!;
    const warps: unknown[] = [];
    s.events.on('warp', (e) => warps.push(e));
    for (const dir of s.route()!) {
      press(s, dir);
      if (warps.length) break;
    }
    expect(warps).toEqual([{ from: a, to: b }]);
    expect(s.cell).toEqual(b);
    run(s, 2);
    expect(warps).toHaveLength(1);
  });

  it('a shut gate rings like a wall, and a turning stone swaps the gates', () => {
    const s = begin({ gates: 2 });
    const { ground } = s;
    const gate = ground.gates.find((g) => g.group === 0)!;
    expect(ground.shut(gate.cell, gate.dir)).toBe(true);
    expect(ground.runAt(gate.cell, gate.dir)).toMatchObject({ axis: gate.dir === 'up' ? 'x' : 'y' });
    const swaps: number[] = [];
    s.events.on('gates', ({ phase }) => swaps.push(phase));
    for (const dir of s.route()!) press(s, dir);
    expect(swaps[0]).toBe(1);
    expect(s.phase).toBe('won');
    s.restart();
    expect(ground.phase).toBe(0);
  });

  it('the door stays shut until all bells have rung', () => {
    const s = begin({ bells: 2 });
    const { ground, maze } = s;
    const asleep: number[] = [];
    s.events.on('doorAsleep', ({ left }) => asleep.push(left));
    // Straight to the door, wherever that leads past.
    const way = maze.solve()!;
    way.slice(1).forEach((c, i) => press(s, DIRS.find((d) => sameCell(moved(way[i]!, d), c))!));
    if (ground.bellsLeft) {
      expect(s.phase).toBe('walk');
      expect(asleep).toEqual([ground.bellsLeft]);
      for (const dir of s.route()!) press(s, dir);
    }
    expect(s.phase).toBe('won');
  });

  it('a pad sinks behind you, and being cut off starts the garden again', () => {
    const s = begin({ pads: 0.6 });
    Object.assign(s, { maze: bare(3, 2).maze, ground: bare(3, 2) });
    const { ground } = s;
    [1, 4].forEach((i) => ground.pads.add(i));
    let edges = 0;
    s.events.on('edge', () => edges++);
    press(s, 'right');
    press(s, 'left');
    expect([...ground.sunk]).toEqual([1]);
    press(s, 'right');
    expect(edges).toBe(1);
    expect(s).toMatchObject({ bumps: 0, phase: 'walk' });
    press(s, 'up');
    press(s, 'right');
    press(s, 'left'); // the second and last pad is behind
    expect(s.phase).toBe('caught');
    run(s, TIMING.water + 0.1);
    expect(s.phase).toBe('ready');
    expect(ground.sunk.size).toBe(0);
  });

  it('a push moves the walker for nothing, but never through a wall or in the middle of a step', () => {
    const s = begin({});
    const dir = DIRS.find((d) => !s.ground.shut(s.cell, d))!;
    const no = DIRS.find((d) => s.ground.shut(s.cell, d))!;
    expect(s.push(no)).toBe(false);
    expect(s.push(dir)).toBe(true);
    expect(s.push(dir)).toBe(false);
    run(s, 0.5);
    expect(s).toMatchObject({ steps: 0, bumps: 0, cell: moved(s.maze.start, dir) });
  });
});
