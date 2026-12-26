import { countStars } from '../core/campaign';
import type { GardenResult, Stars } from '../core/session';
import type { GardenSpec } from '../core/spec';
import { browserStore, readJson, type Store, writeJson } from './storage';

const KEY = 'invisible-maze/progress';

interface Saved {
  version: 1;
  stars: Record<string, Stars>;
  /** The campaign garden opened last. */
  last?: string;
}

/** Stars earned, kept in the browser. A star once earned stays, so they can be collected over several tries. */
export class Progress {
  private data: Saved;

  constructor(private store: Store | null = browserStore()) {
    this.data = read(store);
  }

  stars(id: string): Stars {
    return this.data.stars[id] ?? { door: false, noBump: false, noLantern: false };
  }

  finished = (id: string): boolean => this.stars(id).door;

  /** Stars earned over these gardens. */
  total(gardens: readonly GardenSpec[]): number {
    return gardens.reduce((n, g) => n + countStars(this.stars(g.id)), 0);
  }

  get last(): string | undefined {
    return this.data.last;
  }

  set last(id: string | undefined) {
    this.data.last = id;
    this.save();
  }

  record(result: GardenResult): void {
    this.data.stars[result.gardenId] = merge(this.stars(result.gardenId), result.stars);
    this.save();
  }

  erase(): void {
    this.data = { version: 1, stars: {} };
    writeJson(this.store, KEY, this.data);
  }

  /** Another tab may have earned stars since this one started: keep both. */
  private save(): void {
    for (const [id, stars] of Object.entries(read(this.store).stars)) this.data.stars[id] = merge(this.stars(id), stars);
    writeJson(this.store, KEY, this.data);
  }
}

const merge = (a: Stars, b: Stars): Stars => ({
  door: a.door || b.door,
  noBump: a.noBump || b.noBump,
  noLantern: a.noLantern || b.noLantern,
});

/** Takes only what makes sense from a save, so a damaged one can't break the game. */
function read(store: Store | null): Saved {
  const raw = readJson(store, KEY);
  const out: Saved = { version: 1, stars: {} };
  if (raw?.version !== 1) return out;
  if (typeof raw.last === 'string') out.last = raw.last;
  if (raw.stars && typeof raw.stars === 'object')
    for (const [id, s] of Object.entries(raw.stars as Record<string, Partial<Stars> | null>))
      if (s && typeof s === 'object') out.stars[id] = { door: s.door === true, noBump: s.noBump === true, noLantern: s.noLantern === true };
  return out;
}
