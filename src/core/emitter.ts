/** Minimal typed event emitter. `on` returns its own unsubscribe function. */
export class Emitter<Events extends object> {
  private map = new Map<keyof Events, Set<(payload: never) => void>>();

  on<K extends keyof Events>(type: K, fn: (payload: Events[K]) => void): () => void {
    let set = this.map.get(type);
    if (!set) this.map.set(type, (set = new Set()));
    set.add(fn as (payload: never) => void);
    return () => set.delete(fn as (payload: never) => void);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    for (const fn of [...(this.map.get(type) ?? [])]) (fn as (p: Events[K]) => void)(payload);
  }

  clear(): void {
    this.map.clear();
  }
}
