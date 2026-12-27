import { describe, expect, it } from 'vitest';
import { Progress } from '../src/app/progress';
import { Settings } from '../src/app/settings';
import { CHAPTERS, GARDENS } from '../src/content/gardens';
import { WORLD } from '../src/content/world';
import { chapterOf, isOpen, isPlaceOpen, opener, upNext, wayIn } from '../src/core/campaign';
import { Rng } from '../src/core/rng';
import type { GardenResult } from '../src/core/session';

const none = () => false;
const only = (...ids: string[]) => (id: string) => ids.includes(id);
const open = (f: (id: string) => boolean) => GARDENS.filter((g) => isOpen(CHAPTERS, f, g.id)).map((g) => g.id);
const places = (f: (id: string) => boolean) => CHAPTERS.filter((c) => isPlaceOpen(CHAPTERS, f, c)).map((c) => c.id);

function memory(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}
const result = (gardenId: string, noBump: boolean, noLantern: boolean) =>
  ({ gardenId, stars: { door: true, noBump, noLantern } }) as GardenResult;

describe('campaign', () => {
  it('opens one place to begin with, and the next ones after two gardens there', () => {
    expect(open(none)).toEqual(['first-1', 'first-2']);
    expect(places(only('first-1'))).toEqual(['first-steps']);
    expect(places(only('first-1', 'first-3'))).toEqual(['first-steps', 'courtyard']);
    expect(open(only('first-1', 'first-3'))).toEqual(['first-1', 'first-2', 'first-3', 'first-4', 'court-1', 'court-2']);
    expect(places(only('first-1', 'first-2', 'court-1', 'court-2'))).toEqual(['first-steps', 'courtyard', 'rain', 'bells', 'wind']);
    expect(isOpen(CHAPTERS, none, 'daily')).toBe(false);
  });

  it('opens the last place once two gardens are finished everywhere else', () => {
    const two = CHAPTERS.filter((c) => !c.last).flatMap((c) => c.gardens.slice(0, 2).map((g) => g.id));
    expect(places(only(...two))).toHaveLength(CHAPTERS.length);
    expect(places(only(...two.slice(1)))).not.toContain('far');
    expect(wayIn(CHAPTERS, only(...two.slice(1)), CHAPTERS.at(-1)!)).toContain('1 place to go');
  });

  it('lets every place be reached, each after the places that open it', () => {
    CHAPTERS.forEach((c, i) => {
      for (const id of c.after ?? []) expect(CHAPTERS.findIndex((o) => o.id === id)).toBeLessThan(i);
      expect(WORLD[c.id], c.id).toBeDefined();
    });
  });

  it('keeps open whatever was open before there was a world map', () => {
    // The old game: 19 gardens in a row, and each finished one opened the next two.
    const old = ['first-1', 'first-2', 'first-3', 'first-4', ...['court', 'rain', 'night'].flatMap((c) => [1, 2, 3, 4, 5].map((n) => `${c}-${n}`))];
    const rng = new Rng(3);
    for (let round = 0; round < 300; round++) {
      const done = new Set<string>();
      const wasOpen = () => old.filter((_, i) => i === 0 || old.slice(Math.max(0, i - 2), i + 1).some((id) => done.has(id)));
      for (let n = rng.int(19); n >= 0; n--) {
        const now = open((id) => done.has(id));
        for (const id of wasOpen()) expect(now).toContain(id);
        done.add(rng.pick(wasOpen()));
      }
    }
  });

  it('never leaves a player stuck, whatever they have finished', () => {
    for (let mask = 0; mask < 1500; mask++) {
      const rng = new Rng(mask);
      const share = rng.next();
      const done = new Set(GARDENS.filter(() => rng.next() < share).map((g) => g.id));
      const f = (id: string) => done.has(id);
      const n = upNext(CHAPTERS, f, rng.pick(GARDENS).id);
      expect(n === undefined).toBe(done.size === GARDENS.length);
      if (n) expect(isOpen(CHAPTERS, f, n.id)).toBe(true);
    }
  });

  it('goes on where the player was, then comes back for skipped gardens', () => {
    expect(upNext(CHAPTERS, only('first-1'), 'first-3')?.id).toBe('first-3');
    expect(upNext(CHAPTERS, only('first-1', 'first-3'), 'first-3')?.id).toBe('first-4');
    expect(upNext(CHAPTERS, (id) => id !== 'first-2', 'far-6')?.id).toBe('first-2');
    expect(upNext(CHAPTERS, () => true)).toBeUndefined();
  });

  it('names the garden that opens a closed one', () => {
    for (const c of CHAPTERS)
      c.gardens.slice(2).forEach((g) => {
        const all = CHAPTERS.flatMap((o) => (o === c ? [] : o.gardens.map((x) => x.id)));
        expect(open(only(...all, opener(c, g.id)!.id))).toContain(g.id);
      });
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
