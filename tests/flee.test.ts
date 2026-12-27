import { describe, expect, it } from 'vitest';
import { FLEE, fleeAt, fleeTime, wayBack } from '../src/core/rules/flee';

const cells = (text: string) => text.split(' ').map((p) => ({ x: Number(p[0]), y: Number(p[1]) }));

describe('scared out of the garden', () => {
  it('goes back over its own steps, without detours', () => {
    expect(wayBack(cells('00 10 20 10 11 12'))).toEqual(cells('12 11 10 00'));
    expect(wayBack(cells('00 10 11 01 00 01'))).toEqual(cells('01 00'));
    expect(wayBack(cells('00'))).toEqual(cells('00'));
  });

  it('starts on its tile, ends on the first one, and never leaps', () => {
    const way = cells('32 31 21 11 10 00');
    expect(fleeAt(way, 0)).toMatchObject({ stage: 'touch', x: 3.5, y: 2.5 });
    expect(fleeAt(way, fleeTime(way))).toMatchObject({ stage: 'rest', k: 1, x: 0.5, y: 0.5 });
    let last = fleeAt(way, 0);
    for (let t = 0; t < fleeTime(way); t += 1 / 60) {
      const now = fleeAt(way, t);
      expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(FLEE.pace / 60 + 0.01);
      last = now;
    }
  });

  it('copes with being caught on the first tile, and hurries when it is far', () => {
    const near = cells('00');
    for (let t = 0; t < 3; t += 0.05) expect(fleeAt(near, t)).toMatchObject({ x: 0.5, y: 0.5 });
    const far = Array.from({ length: 60 }, (_, i) => ({ x: 60 - i, y: 0 }));
    expect(fleeTime(far)).toBeLessThan(3.5);
  });
});
