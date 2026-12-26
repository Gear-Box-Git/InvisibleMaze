import { describe, expect, it } from 'vitest';
import { Progress } from '../src/app/progress';
import { Settings } from '../src/app/settings';
import { CHAPTERS, GARDENS } from '../src/content/gardens';
import { chapterOf, isOpen, opener, upNext } from '../src/core/campaign';
import type { GardenResult } from '../src/core/session';

const ids = GARDENS.map((g) => g.id);
const done = (...n: number[]) => (id: string) => n.includes(ids.indexOf(id));
const open = (f: (id: string) => boolean) => ids.map((id, i) => (isOpen(GARDENS, f, id) ? i : -1)).filter((i) => i >= 0);

function memory(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}
const result = (gardenId: string, noBump: boolean, noLantern: boolean) =>
  ({ gardenId, stars: { door: true, noBump, noLantern } }) as GardenResult;

describe('campaign', () => {
  it('opens only the first garden to begin with, then two after each finished one', () => {
    expect(open(done())).toEqual([0]);
    expect(open(done(0))).toEqual([0, 1, 2]);
    expect(open(done(0, 2))).toEqual([0, 1, 2, 3, 4]);
    expect(isOpen(GARDENS, done(), 'daily')).toBe(false);
  });

  it('never leaves a player stuck, whatever they have finished', () => {
    for (let mask = 0; mask < 2000; mask++) {
      const f = (id: string) => ((mask * 2654435761) >>> ids.indexOf(id)) % 2 === 1;
      const n = upNext(GARDENS, f, ids[mask % ids.length]);
      expect(n === undefined).toBe(ids.every(f));
      if (n) expect(isOpen(GARDENS, f, n.id)).toBe(true);
    }
  });

  it('goes on from the garden played last, and comes back for skipped ones', () => {
    expect(upNext(GARDENS, done(0), ids[2])?.id).toBe(ids[2]);
    expect(upNext(GARDENS, done(0, 2), ids[2])?.id).toBe(ids[3]);
    const allBut1 = (id: string) => id !== ids[1];
    expect(upNext(GARDENS, allBut1, ids.at(-1))?.id).toBe(ids[1]);
    expect(upNext(GARDENS, () => true)).toBeUndefined();
  });

  it('names a garden that opens a closed one', () => {
    for (let i = 1; i < ids.length; i++) {
      const by = ids.indexOf(opener(GARDENS, ids[i]!)!.id);
      expect(open(done(by))).toContain(i);
    }
    expect(chapterOf(CHAPTERS, 'rain-2')?.id).toBe('rain');
  });
});

describe('progress', () => {
  it('collects stars over several tries and keeps them', () => {
    const store = memory();
    const p = new Progress(store);
    p.record(result('court-1', true, false));
    p.record(result('court-1', false, true));
    p.last = 'court-1';
    const again = new Progress(store);
    expect(again.stars('court-1')).toEqual({ door: true, noBump: true, noLantern: true });
    expect(again.total(GARDENS)).toBe(3);
    expect(again.last).toBe('court-1');
  });

  it('keeps stars earned in another tab', () => {
    const store = memory();
    const a = new Progress(store);
    const b = new Progress(store);
    a.record(result('first-1', true, true));
    b.record(result('first-2', true, true));
    expect(new Progress(store).total(GARDENS)).toBe(6);
  });

  it('erases', () => {
    const store = memory();
    const p = new Progress(store);
    p.record(result('first-1', true, true));
    p.erase();
    p.last = 'first-1';
    expect(new Progress(store).total(GARDENS)).toBe(0);
  });

  it('survives a damaged, foreign or missing save', () => {
    for (const raw of ['{', '7', '[]', 'null', '{"version":9}', '{"version":1,"stars":7}', '{"version":1,"stars":{"first-1":null,"first-2":3,"first-3":{"door":"x"}},"last":4}']) {
      const p = new Progress(memory({ 'invisible-maze/progress': raw }));
      expect(p.total(GARDENS)).toBe(0);
      expect(p.last).toBeUndefined();
    }
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    const p = new Progress(blocked);
    p.record(result('first-1', true, true));
    expect(p.finished('first-1')).toBe(true);
  });
});

describe('settings', () => {
  it('applies at once, is kept, and ignores nonsense', () => {
    const store = memory({ 'invisible-maze/settings': '{"music":4,"sounds":0}' });
    const heard: number[] = [];
    const s = new Settings((v) => heard.push(v.music, v.sounds), store);
    s.set('music', 0.25);
    expect(heard).toEqual([0.6, 0, 0.25, 0]);
    expect(new Settings(() => {}, store).values).toEqual({ music: 0.25, sounds: 0 });
  });
});
