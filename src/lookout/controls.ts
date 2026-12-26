import type { Dir } from '../core/grid';
import type { GardenSession } from '../core/session';
import type { Stage } from '../render/stage';
import { h } from '../ui/dom';

/** Tiles per second when the lamp is moved with keys. */
const KEY_SPEED = 5;
/** How quickly the lamp follows. It has some weight, so sweeping the garden takes a moment. */
const FOLLOW = 7;
/** Under a finger the light sits a little higher, so the hand doesn't cover it. CSS pixels. */
const FINGER_LIFT = 46;
const SWIPE = 24;

export const WALK_KEYS: Record<string, Dir> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};

/** Points the lamp with mouse, finger or, unless the walker needs them, the arrow keys. */
export class LampControl {
  /** Where the light falls, in world units. */
  x: number;
  z: number;
  private toX: number;
  private toZ: number;
  private held = new Set<Dir>();
  private stop = new AbortController();

  constructor(stage: Stage, private width: number, private height: number, private active: () => boolean, useKeys: boolean) {
    this.x = this.toX = 0.5;
    this.z = this.toZ = -0.5;
    const opts = { signal: this.stop.signal };
    const c = stage.canvas;
    const point = (e: PointerEvent) => {
      if (!active()) return;
      const p = stage.screenToFloor(e.clientX, e.clientY - (e.pointerType === 'touch' ? FINGER_LIFT : 0));
      if (p) this.point(p.x, p.z);
    };
    c.addEventListener('pointermove', point, opts);
    c.addEventListener('pointerdown', point, opts);
    if (!useKeys) return;
    addEventListener('keydown', (e) => {
      const dir = WALK_KEYS[e.code];
      if (!dir || !active() || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.held.add(dir);
    }, opts);
    addEventListener('keyup', (e) => {
      const dir = WALK_KEYS[e.code];
      if (dir) this.held.delete(dir);
    }, opts);
    addEventListener('blur', () => this.held.clear(), opts);
  }

  private point(x: number, z: number): void {
    this.toX = Math.min(this.width, Math.max(0, x));
    this.toZ = Math.max(-this.height, Math.min(0, z));
  }

  update(dt: number): void {
    if (!this.active()) this.held.clear();
    const on = (d: Dir) => Number(this.held.has(d));
    if (this.held.size) {
      const step = KEY_SPEED * dt;
      this.point(this.toX + (on('right') - on('left')) * step, this.toZ + (on('down') - on('up')) * step);
    }
    const k = 1 - Math.exp(-dt * FOLLOW);
    this.x += (this.toX - this.x) * k;
    this.z += (this.toZ - this.z) * k;
  }

  dispose(): void {
    this.stop.abort();
  }
}

/** Sharing one screen: the walker's keys and, on touch screens, a pad to swipe on with closed eyes. */
export function sharedWalk(ui: HTMLElement, session: GardenSession, active: () => boolean): () => void {
  const stop = new AbortController();
  const opts = { signal: stop.signal };
  addEventListener('keydown', (e) => {
    const dir = WALK_KEYS[e.code];
    if (!dir || !active() || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) session.move(dir);
  }, opts);

  let pad: HTMLElement | null = null;
  if (matchMedia('(any-pointer: coarse)').matches) {
    pad = h('div.walk-pad', { 'aria-label': 'Walker: swipe here' }, 'Walker swipes here');
    let from: { id: number; x: number; y: number; done?: true } | null = null;
    pad.addEventListener('pointerdown', (e) => {
      if (from || !active()) return;
      from = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try {
        pad?.setPointerCapture(e.pointerId);
      } catch {
        // Pointer already gone.
      }
    }, opts);
    pad.addEventListener('pointermove', (e) => {
      if (!from || from.done || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (Math.hypot(dx, dy) < SWIPE) return;
      session.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down');
      // One swipe, one tile: with closed eyes a longer drag must not count twice.
      from.done = true;
    }, opts);
    const up = (e: PointerEvent) => {
      if (e.pointerId === from?.id) from = null;
    };
    pad.addEventListener('pointerup', up, opts);
    pad.addEventListener('pointercancel', up, opts);
    ui.append(pad);
  }
  // Feel the wall as well as hear it.
  const off = session.events.on('bump', () => navigator.vibrate?.(70));
  return () => {
    stop.abort();
    off();
    pad?.remove();
  };
}
