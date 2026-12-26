import { browserStore, readJson, type Store, writeJson } from './storage';

const KEY = 'invisible-maze/settings';

/** Both 0..1. */
export interface SettingValues {
  music: number;
  sounds: number;
}

/** What the player has set, kept in the browser apart from progress. */
export class Settings {
  readonly values: SettingValues = { music: 0.6, sounds: 0.8 };

  constructor(private onChange: (v: SettingValues) => void, private store: Store | null = browserStore()) {
    const raw = readJson(store, KEY);
    for (const k of ['music', 'sounds'] as const) {
      const v = raw?.[k];
      if (typeof v === 'number' && v >= 0 && v <= 1) this.values[k] = v;
    }
    onChange(this.values);
  }

  set(key: keyof SettingValues, value: number): void {
    this.values[key] = value;
    writeJson(this.store, KEY, this.values);
    this.onChange(this.values);
  }
}
