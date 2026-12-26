export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The browser's storage, or null where it is blocked. */
export function browserStore(): Store | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Parsed JSON, or null if it is missing or damaged. */
export function readJson(store: Store | null, key: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(store?.getItem(key) ?? 'null');
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Private mode or full storage: what was to be saved then lasts for this visit only. */
export function writeJson(store: Store | null, key: string, value: unknown): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // See above.
  }
}
