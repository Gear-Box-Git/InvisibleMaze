import { describe, expect, it } from 'vitest';
import { Sharpness } from '../src/render/sharpness';

/** Runs a device whose frame time depends on the pixel ratio. Returns every ratio it was given. */
const run = (best: number, cost: (ratio: number) => number, frames = 2000) => {
  const s = new Sharpness(best);
  const seen = [best];
  for (let i = 0; i < frames; i++) {
    const next = s.frame(cost(seen.at(-1)!));
    if (next !== null) seen.push(next);
  }
  return seen;
};

describe('sharpness', () => {
  it('stays at its best on a fast device', () => {
    expect(run(2, () => 1 / 60)).toEqual([2]);
  });

  it('gives up pixels until the picture is smooth, and no more', () => {
    expect(run(2, (r) => (r > 1.5 ? 0.04 : 1 / 60))).toEqual([2, 1.44]);
  });

  it('keeps the lowest level where it helps but is still slow', () => {
    expect(run(2, (r) => 0.02 * r * r)).toEqual([2, 1.44, 1]);
    expect(run(2, (r) => 0.03 * r)).toEqual([2, 1.44, 1]);
  });

  it('goes back to sharp when fewer pixels do not help', () => {
    expect(run(2, () => 1 / 30)).toEqual([2, 1.44, 1, 2]);
  });

  it('never goes below one pixel per point', () => {
    expect(run(1, () => 0.1)).toEqual([1]);
    expect(run(1.3, (r) => 0.05 * r)).toEqual([1.3, 1]);
  });

  it('ignores a hidden page and a single hiccup', () => {
    const s = new Sharpness(2);
    for (let i = 0; i < 1000; i++) expect(s.frame(i % 30 ? 1 / 60 : 3)).toBeNull();
    for (let i = 0; i < 1000; i++) expect(s.frame(i % 20 ? 1 / 60 : 0.2)).toBeNull();
  });
});
