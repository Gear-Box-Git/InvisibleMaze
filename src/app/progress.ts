import type { GardenResult, Stars } from '../core/session';

const KEY = 'invisible-maze/progress';

interface Saved {
  version: 1;
  stars: Record<string, Stars>;
}

/** Stars earned, kept in the browser. A star once earned stays, so they can be collected over several tries. */
export class Progress {
  private data: Saved = { version: 1, stars: {} };

  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage()) {
    try {
      const raw = JSON.parse(this.storage?.getItem(KEY) ?? 'null') as Saved | null;
      if (raw?.version === 1 && raw.stars && typeof raw.stars === 'object') this.data = raw;
    } catch {
      // Unreadable save: begin again rather than fail to start.
    }
  }

  stars(id: string): Stars {
    return this.data.stars[id] ?? { door: false, noBump: false, noLantern: false };
  }

  finished(id: string): boolean {
    return this.stars(id).door;
  }

  record(result: GardenResult): void {
    const old = this.stars(result.gardenId);
    this.data.stars[result.gardenId] = {
      door: old.door || result.stars.door,
      noBump: old.noBump || result.stars.noBump,
      noLantern: old.noLantern || result.stars.noLantern,
    };
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Private mode or full storage: progress lasts for this visit only.
    }
  }
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
