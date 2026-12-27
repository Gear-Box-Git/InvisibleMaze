import { describe, expect, it } from 'vitest';
import { GARDENS } from '../src/content/gardens';
import { OPPOSITE } from '../src/core/grid';
import { generateMaze } from '../src/core/maze';
import { WallCat } from '../src/core/rules/cat';
import { Fireflies, FIREFLY } from '../src/core/rules/fireflies';
import { sheltered, STIR, Wind } from '../src/core/rules/wind';
import { GardenSession } from '../src/core/session';

describe('wind', () => {
  it('stirs first, pushes as often as it is strong, then rests', () => {
    const w = new Wind({ calm: 5, force: 2, ways: ['left'] }, 1);
    let pushes = 0;
    let stirred = 0;
    for (let i = 0; i < 60 * 60; i++) {
      if (w.update(1 / 60)) {
        pushes++;
        expect(w.blowing).toBe(true);
        expect(w.time).toBeGreaterThanOrEqual(STIR - 1e-6);
      }
      if (w.stirring) stirred++;
    }
    expect(w.count).toBeGreaterThan(5);
    expect(Math.abs(pushes - w.count * 2)).toBeLessThanOrEqual(2);
    expect(stirred / 60 / w.count).toBeCloseTo(STIR, 0);
  });

  it('repeats exactly after a reset', () => {
    const w = new Wind({ calm: 3 }, 7);
    const log = () => Array.from({ length: 1800 }, () => (w.update(1 / 60) ? w.dir : '')).join('');
    const first = log();
    w.reset();
    expect(log()).toBe(first);
  });

  it('is kept off by a hidden wall at your back, not by one in front', () => {
    const maze = generateMaze({ seed: 4, width: 6, height: 5 });
    for (let i = 0; i < 30; i++)
      for (const d of ['up', 'right', 'down', 'left'] as const) {
        const c = { x: i % 6, y: Math.floor(i / 6) };
        expect(sheltered(maze, c, d)).toBe(maze.blocked(c, OPPOSITE[d]) && !maze.isEdge(c, OPPOSITE[d]));
      }
  });
});

describe('the cat', () => {
  it.each(GARDENS.filter((g) => g.cat).map((g) => [g.id, g] as const))('%s: shows every wall within a minute, and only walls', (_, g) => {
    const { maze } = new GardenSession(g);
    const cat = new WallCat(maze, g.cat!, g.seed);
    const units = new Set<string>();
    let t = 0;
    for (; cat.rounds < 1 && t < 90; t += 1 / 60) {
      cat.update(1 / 60);
      if (!cat.onWall) continue;
      const along = Number.isInteger(+cat.y.toFixed(6)) ? 'x' : 'y';
      const at = along === 'x' ? cat.y : cat.x;
      const k = along === 'x' ? cat.x : cat.y;
      if (Math.abs(k - Math.round(k)) < 0.02) continue;
      expect(maze.runs().some((r) => r.axis === along && Math.abs(r.at - at) < 1e-6 && r.from <= k && k <= r.to)).toBe(true);
      units.add(`${along}${Math.round(at)}:${Math.floor(k)}`);
    }
    expect(units.size).toBe(cat.walls);
    expect(t).toBeLessThan(60);
  });

  it('sits still in a garden without walls', () => {
    const maze = generateMaze({ seed: 1, width: 2, height: 2, openness: 1 });
    maze.wallRight.fill(false);
    maze.wallUp.fill(false);
    const cat = new WallCat(maze, 2, 1);
    for (let i = 0; i < 100; i++) cat.update(0.1);
    expect([cat.x, cat.y, cat.onWall]).toEqual([0, 0, false]);
  });
});

describe('fireflies', () => {
  it.each(GARDENS.filter((g) => g.fireflies).map((g) => [g.id, g] as const))('%s: stay inside, and together light every tile in two minutes', (_, g) => {
    const f = new Fireflies(g.fireflies!, g.width, g.height, g.seed);
    const lit = new Set<number>();
    for (let i = 0; i < 120 * 30; i++) {
      f.update(1 / 30, null);
      for (const { x, y } of f.all) {
        expect(x > 0 && y > 0 && x < g.width && y < g.height).toBe(true);
        for (let c = 0; c < g.width * g.height; c++) if (Math.hypot((c % g.width) + 0.5 - x, Math.floor(c / g.width) + 0.5 - y) < FIREFLY.radius) lit.add(c);
      }
    }
    expect(lit.size).toBeGreaterThanOrEqual(g.width * g.height - 4);
  });

  it('come along when touched, for a while, and not again at once', () => {
    const f = new Fireflies(1, 6, 5, 2);
    const [fly] = f.all;
    expect(f.update(1 / 60, { x: fly!.x, y: fly!.y })).toHaveLength(1);
    const walker = { x: 1, y: 1 };
    for (let i = 0; i < 60; i++) f.update(1 / 60, walker);
    expect(Math.hypot(fly!.x - 1, fly!.y - 1)).toBeLessThan(0.5);
    for (let t = 0; t < FIREFLY.stay; t += 1 / 60) f.update(1 / 60, walker);
    expect(fly!.state).toBe('leaving');
  });
});
