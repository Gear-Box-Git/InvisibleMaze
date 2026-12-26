import * as THREE from 'three';
import type { Dir } from '../core/grid';
import type { GardenSession } from '../core/session';
import type { Stage } from '../render/stage';

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};
/** Hold this long before the walker keeps going by itself, so one press is always one tile. */
const HOLD = 0.3;
const SWIPE = 26;

export interface InputActions {
  /** false: only R and Esc work, because someone or something else moves the walker. */
  walk?: boolean;
  onRestart(): void;
  onMenu(): void;
}

/** Keyboard, swipe and tap for one garden. */
export class Input {
  private on = true;
  private held: { dir: Dir; time: number; source: string } | null = null;
  private touch: { id: number; x: number; y: number; swiped: boolean } | null = null;
  private stop = new AbortController();
  private off: () => void;

  constructor(private session: GardenSession, private stage: Stage, actions: InputActions) {
    const opts = { signal: this.stop.signal };
    addEventListener('keydown', (e) => {
      if (!this.on || e.ctrlKey || e.metaKey || e.altKey) return;
      const onButton = e.target instanceof HTMLButtonElement;
      const dir = KEYS[e.code];
      if (actions.walk === false && (dir || e.code === 'Space')) return;
      if (dir) {
        e.preventDefault();
        if (!e.repeat) this.press(dir, e.code);
      } else if (e.code === 'Space' && !onButton) {
        e.preventDefault();
        if (!e.repeat) session.raiseLantern();
      } else if (e.code === 'KeyR' && !e.repeat) actions.onRestart();
      else if (e.code === 'Escape' && !e.repeat) actions.onMenu();
    }, opts);
    addEventListener('keyup', (e) => this.release(e.code), opts);
    addEventListener('blur', () => (this.held = null), opts);

    const c = stage.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (!this.on || this.touch || actions.walk === false) return;
      this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, swiped: false };
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // Pointer already gone.
      }
    }, opts);
    c.addEventListener('pointermove', (e) => {
      const t = this.touch;
      if (!t || e.pointerId !== t.id) return;
      const dx = e.clientX - t.x;
      const dy = e.clientY - t.y;
      if (Math.hypot(dx, dy) < SWIPE) return;
      const dir = this.screenDir(dx, dy);
      // Keep the anchor under the finger, so turning mid-swipe works.
      t.x = e.clientX;
      t.y = e.clientY;
      if (t.swiped && this.held?.dir === dir) return;
      t.swiped = true;
      this.press(dir, 'touch');
    }, opts);
    const up = (e: PointerEvent) => {
      const t = this.touch;
      if (!t || e.pointerId !== t.id) return;
      this.touch = null;
      this.release('touch');
      if (!t.swiped && e.type === 'pointerup') this.tap(e.clientX, e.clientY);
    };
    c.addEventListener('pointerup', up, opts);
    c.addEventListener('pointercancel', up, opts);

    // Never walk into the same wall twice from one long press.
    this.off = session.events.on('bump', () => (this.held = null));
  }

  /** Off while a screen is over the garden. */
  set enabled(v: boolean) {
    this.on = v;
    this.held = this.touch = null;
  }

  update(dt: number): void {
    if (!this.held || !this.session.canMove) return;
    this.held.time += dt;
    if (this.held.time > HOLD && !this.session.motionKind) this.session.move(this.held.dir);
  }

  dispose(): void {
    this.stop.abort();
    this.off();
  }

  private press(dir: Dir, source: string): void {
    this.held = { dir, time: 0, source };
    this.session.move(dir);
  }

  private release(source: string): void {
    if (this.held?.source === source) this.held = null;
  }

  /** One step towards the tapped tile. */
  private tap(x: number, y: number): void {
    const p = this.stage.screenToFloor(x, y);
    if (!p) return;
    const me = this.session.position;
    const dx = p.x - me.x;
    const dy = -p.z - me.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.45) return;
    this.session.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'up' : 'down');
  }

  /** The garden is drawn at an angle: find which way along the tiles a swipe points. */
  private screenDir(dx: number, dy: number): Dir {
    const me = this.session.position;
    const o = this.stage.toScreen(new THREE.Vector3(me.x, 0, -me.y));
    const r = this.stage.toScreen(new THREE.Vector3(me.x + 1, 0, -me.y));
    const u = this.stage.toScreen(new THREE.Vector3(me.x, 0, -me.y - 1));
    const along = (p: { x: number; y: number }) => {
      const vx = p.x - o.x;
      const vy = p.y - o.y;
      return (vx * dx + vy * dy) / Math.hypot(vx, vy);
    };
    const a = along(r);
    const b = along(u);
    return Math.abs(a) > Math.abs(b) ? (a > 0 ? 'right' : 'left') : b > 0 ? 'up' : 'down';
  }
}
