/**
 * Grid conventions, shared by rules and rendering:
 *   x runs right along the front edge, 0 .. width-1
 *   y runs away from the camera,       0 .. height-1
 * The walker starts at (0, 0), front left. The door is behind (width-1, height-1), back right.
 * World space: tile centre = (x + 0.5, 0, -(y + 0.5)). One tile is one unit.
 */
export interface Cell {
  x: number;
  y: number;
}

export type Dir = 'up' | 'right' | 'down' | 'left';

export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];

export const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = { up: 'down', right: 'left', down: 'up', left: 'right' };

export const moved = (c: Cell, d: Dir): Cell => ({ x: c.x + DELTA[d].x, y: c.y + DELTA[d].y });
export const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;
