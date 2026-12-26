import { describe, expect, it } from 'vitest';
import { type Dir, DIRS, moved, sameCell } from '../src/core/grid';
import { GardenSession, TIMING } from '../src/core/session';
import type { GardenSpec } from '../src/core/spec';

const spec: GardenSpec = {
  id: 't', name: 'T', seed: 3, width: 6, height: 5, flash: 3, lights: 3, theme: 'day', openness: 0.2,
};
const run = (s: GardenSession, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) s.update(1 / 60);
};
const ready = () => {
  const s = new GardenSession(spec);
  run(s, TIMING.ready + spec.flash + 0.1);
  return s;
};
const solveBy = (s: GardenSession) => {
  const path = s.maze.solve(s.cell)!;
  for (let i = 1; i < path.length; i++) {
    s.move(DIRS.find((d) => sameCell(moved(path[i - 1]!, d), path[i]!))!);
    run(s, TIMING.step + 0.03);
  }
};
const wallDir = (s: GardenSession): Dir | undefined =>
  DIRS.find((d) => s.maze.blocked(s.cell, d) && !s.maze.isEdge(s.cell, d));

describe('garden session', () => {
  it('goes ready, look, walk, and ignores input before walk', () => {
    const s = new GardenSession(spec);
    s.move('right');
    s.move('up');
    expect(s.steps + s.bumps).toBe(0);
    run(s, TIMING.ready + 0.1);
    expect(s.phase).toBe('look');
    s.move('right');
    s.raiseLantern();
    expect(s.steps + s.bumps).toBe(0);
    expect(s.lightsLeft).toBe(3);
    run(s, spec.flash);
    expect(s.phase).toBe('walk');
  });

  it('gives three stars for a clean run', () => {
    const s = ready();
    solveBy(s);
    expect(s.phase).toBe('won');
    expect(s.result().count).toBe(3);
    expect(s.trail).toEqual(s.maze.solve());
  });

  it('a bump keeps you in place, tells which wall, and costs one star', () => {
    const s = ready();
    let hit = null;
    s.events.on('bump', (e) => (hit = e));
    const d = wallDir(s)!;
    s.move(d);
    run(s, TIMING.bump + 0.05);
    expect(s.cell).toEqual({ x: 0, y: 0 });
    expect(hit).toMatchObject({ dir: d });
    solveBy(s);
    expect(s.result().stars).toEqual({ door: true, noBump: false, noLantern: true });
  });

  it('the border costs nothing', () => {
    const s = ready();
    s.move('down');
    run(s, 0.5);
    expect(s.bumps).toBe(0);
  });

  it('has three lights and one star less when used', () => {
    const s = ready();
    let empty = 0;
    s.events.on('lanternEmpty', () => empty++);
    for (let i = 0; i < 4; i++) {
      s.raiseLantern();
      s.raiseLantern();
      run(s, TIMING.lantern + 0.05);
    }
    expect(s.lightsLeft).toBe(0);
    expect(empty).toBeGreaterThan(0);
    solveBy(s);
    expect(s.result().stars).toEqual({ door: true, noBump: true, noLantern: false });
  });

  it('being caught starts the attempt again', () => {
    const s = ready();
    solveBy(s);
    s.restart();
    run(s, TIMING.ready + spec.flash + 0.1);
    s.raiseLantern();
    s.fail('moth');
    expect(s.phase).toBe('caught');
    run(s, TIMING.caught + 0.05);
    expect(s.phase).toBe('ready');
    expect(s).toMatchObject({ steps: 0, bumps: 0, lightsLeft: 3, attempts: 3, cell: { x: 0, y: 0 } });
  });

  it('remembers one input during a step, but not a repeat bump', () => {
    const s = ready();
    const d = wallDir(s)!;
    s.move(d);
    s.move(d);
    run(s, 1);
    expect(s.bumps).toBe(1);
  });
});
