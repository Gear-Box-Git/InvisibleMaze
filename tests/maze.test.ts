import { describe, expect, it } from 'vitest';
import { GARDENS } from '../src/content/gardens';
import { DIRS, moved, OPPOSITE } from '../src/core/grid';
import { countTurns, generateMaze } from '../src/core/maze';

describe('maze generation', () => {
  it('reaches every tile, for many seeds, sizes and openness values', () => {
    for (let seed = 0; seed < 400; seed++) {
      const width = 2 + (seed % 9);
      const height = 2 + (seed % 7);
      const maze = generateMaze({ seed, width, height, openness: (seed % 11) / 10, turns: seed % 12 });
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) expect(maze.solve(maze.start, { x, y })).not.toBeNull();
    }
  });

  it('is the same for the same seed and differs between seeds', () => {
    const a = generateMaze({ seed: 'a', width: 7, height: 5 });
    expect(generateMaze({ seed: 'a', width: 7, height: 5 })).toEqual(a);
    expect(generateMaze({ seed: 'b', width: 7, height: 5 })).not.toEqual(a);
  });

  it('has two-sided walls, and runs that cover exactly the walls', () => {
    const maze = generateMaze({ seed: 5, width: 9, height: 7 });
    let blocked = 0;
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 9; x++)
        for (const d of DIRS) {
          const c = { x, y };
          if (maze.isEdge(c, d)) continue;
          expect(maze.blocked(c, d)).toBe(maze.blocked(moved(c, d), OPPOSITE[d]));
          expect(maze.runAt(c, d) !== null).toBe(maze.blocked(c, d));
          if (maze.blocked(c, d)) blocked++;
        }
    expect(maze.runs().reduce((n, r) => n + r.to - r.from, 0)).toBe(blocked / 2);
  });
});

describe('campaign gardens', () => {
  it('have unique ids and hit their wanted number of turns', () => {
    expect(new Set(GARDENS.map((g) => g.id)).size).toBe(GARDENS.length);
    for (const g of GARDENS) {
      const path = generateMaze(g).solve()!;
      expect(Math.abs(countTurns(path) - g.turns!), g.id).toBeLessThanOrEqual(1);
    }
  });
});
