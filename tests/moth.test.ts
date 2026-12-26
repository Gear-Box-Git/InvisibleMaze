import { describe, expect, it } from 'vitest';
import { nightGarden } from '../src/content/chapters/night';
import { type Cell, DIRS, moved } from '../src/core/grid';
import { generateMaze } from '../src/core/maze';
import { Moth, MOTH, mothHome } from '../src/core/rules/moth';
import { TIMING } from '../src/core/session';

const FAR: Cell = { x: 99, y: 99 };
/** Returns when it caught the walker, or null. */
const fly = (m: Moth, seconds: number, walker = FAR) => {
  for (let t = 0; t < seconds; t += 1 / 60) if (m.update(1 / 60, walker)) return t;
  return null;
};

describe('moth', () => {
  it('sleeps until it sees a light', () => {
    const m = new Moth({ x: 4.5, y: 4.5 });
    expect(fly(m, 60, { x: 4.5, y: 4.5 })).toBeNull();
    expect(m).toMatchObject({ state: 'asleep', x: 4.5, y: 4.5 });
  });

  it('flies to the light, lands when it said it would, and sleeps there', () => {
    const m = new Moth({ x: 6.5, y: 4.5 });
    m.see(0.5, 0.5);
    const due = m.secondsLeft;
    expect(due).toBeGreaterThan(2);
    fly(m, due - 0.1);
    expect(m.state).toBe('landing');
    fly(m, 0.2);
    expect(m.state).toBe('resting');
    fly(m, MOTH.resting + 0.1);
    expect(m).toMatchObject({ state: 'asleep', x: 0.5, y: 0.5 });
  });

  it('catches a walker who stayed, and not one who left', () => {
    const near = new Moth({ x: 5.5, y: 0.5 });
    near.see(1.5, 0.5);
    expect(fly(near, 9, { x: 1.9, y: 0.5 })).not.toBeNull();
    expect(near.state).toBe('caught');
    const left = new Moth({ x: 5.5, y: 0.5 });
    left.see(1.5, 0.5);
    expect(fly(left, 9, { x: 2.5, y: 0.5 })).toBeNull();
  });

  it('follows the newest light', () => {
    const m = new Moth({ x: 6.5, y: 0.5 });
    m.see(0.5, 0.5);
    fly(m, 1.2);
    m.see(6.5, 5.5);
    fly(m, 9);
    expect(m).toMatchObject({ x: 6.5, y: 5.5, state: 'asleep' });
  });

  it('gives the same notice for a light raised while it is in the air or landing', () => {
    for (let wait = 0; wait < 4; wait += 0.1) {
      const m = new Moth({ x: 4.5, y: 0.5 });
      m.see(0.5, 0.5);
      fly(m, wait);
      const here = { x: m.x, y: m.y };
      m.see(here.x, here.y);
      const t = fly(m, 5, here);
      expect(t).toBeGreaterThan(MOTH.notice + MOTH.landing - 0.05);
    }
  });

  it('goes home on reset', () => {
    const m = new Moth({ x: 6.5, y: 0.5 });
    m.see(0.5, 0.5);
    fly(m, 9, { x: 0.5, y: 0.5 });
    m.reset();
    expect(m).toMatchObject({ x: 6.5, y: 0.5, state: 'asleep', target: null });
  });

  it.each(nightGarden.gardens)('$id: from every tile there is time to look for the full second and still get away', (g) => {
    const maze = generateMaze(g);
    const home = mothHome(maze, g.seed);
    expect(home).toEqual(mothHome(maze, g.seed));
    for (let i = 0; i < maze.width * maze.height; i++) {
      const light = { x: i % maze.width, y: Math.floor(i / maze.width) };
      // Fewest steps to a tile out of its reach.
      let ring = [light];
      let steps = 0;
      while (!ring.some((c) => Math.hypot(c.x - light.x, c.y - light.y) >= MOTH.radius)) {
        ring = ring.flatMap((c) => DIRS.filter((d) => !maze.blocked(c, d)).map((d) => moved(c, d)));
        steps++;
      }
      // Worst case: the moth already sits on this very tile.
      const m = new Moth({ x: light.x + 0.5, y: light.y + 0.5 }, g.mothSpeed);
      m.see(light.x + 0.5, light.y + 0.5);
      expect(m.secondsLeft).toBeGreaterThan(TIMING.lantern + steps * TIMING.step);
    }
  });
});
