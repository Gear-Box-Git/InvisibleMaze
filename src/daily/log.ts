import type { SavedAttempt } from '../core/session';

const KEY = 'invisible-maze/daily';
const KEEP = 60;

interface Saved {
  version: 1;
  days: Record<string, SavedAttempt>;
}

const ended = (a: SavedAttempt | undefined): boolean => a?.stage === 'won' || a?.stage === 'caught';

/** The one attempt at each day's maze, kept in the browser. */
export class DailyLog {
  private data: Saved = { version: 1, days: {} };

  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    this.read();
  }

  get(day: string): SavedAttempt | undefined {
    this.read();
    return this.data.days[day];
  }

  ended(day: string): boolean {
    return ended(this.get(day));
  }

  /** Has the player seen or done anything in this day's garden? */
  begun(day: string): boolean {
    const a = this.get(day);
    return !!a && (a.stage !== 'look' || a.looked > 0);
  }

  put(day: string, attempt: SavedAttempt): void {
    // Another tab may have written since, and an attempt that has ended stays as it is.
    if (this.ended(day)) return;
    this.data.days[day] = attempt;
    for (const old of Object.keys(this.data.days).sort().slice(0, -KEEP)) delete this.data.days[old];
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Private mode or full storage: remembered for this visit only.
      this.storage = null;
    }
  }

  private read(): void {
    try {
      const raw = JSON.parse(this.storage?.getItem(KEY) ?? 'null') as Saved | null;
      if (raw?.version === 1 && raw.days && typeof raw.days === 'object') this.data = raw;
    } catch {
      // Unreadable: keep what this visit knows.
    }
  }
}

function browserStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export const dailyLog = new DailyLog();
