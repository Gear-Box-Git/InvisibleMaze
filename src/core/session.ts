import { type Cell, DELTA, type Dir, moved, sameCell } from './grid';
import { Emitter } from './emitter';
import { generateMaze, type Maze, type WallRun } from './maze';
import type { GardenSpec } from './spec';

/**
 * ready  - the garden arrives, no walls yet
 * look   - walls are up, the walker can't move
 * walk   - walls are hidden, no clock
 * won    - reached the door
 * caught - a hazard ended the attempt; it starts again by itself
 */
export type Phase = 'ready' | 'look' | 'walk' | 'won' | 'caught';

export interface Stars {
  door: boolean;
  noBump: boolean;
  noLantern: boolean;
}

export interface GardenResult {
  gardenId: string;
  stars: Stars;
  count: number;
  steps: number;
  bumps: number;
  lightsUsed: number;
  /** Seconds spent walking. Shown nowhere as a clock; there for statistics. */
  seconds: number;
}

export interface SessionEvents {
  phase: { phase: Phase; from: Phase };
  /** A step has begun. The walker arrives TIMING.step seconds later. */
  step: { from: Cell; to: Cell; dir: Dir };
  arrive: { cell: Cell };
  /** Walked into a hidden wall. */
  bump: { cell: Cell; dir: Dir; run: WallRun };
  /** Walked into the garden's visible border. Costs nothing. */
  edge: { cell: Cell; dir: Dir };
  /** Asked to walk while something keeps the walker in place. */
  held: { dir: Dir };
  /** The lantern went up. x and y are in tiles (tile centres are at .5). */
  lantern: { x: number; y: number; left: number };
  /** The lantern was asked for but is empty. */
  lanternEmpty: Record<string, never>;
  caught: { by: string };
  /** The attempt begins again from the first tile. */
  restart: Record<string, never>;
  won: GardenResult;
}

export const TIMING = {
  ready: 1.1,
  step: 0.24,
  bump: 0.34,
  lantern: 1,
  caught: 1.6,
};

export const LANTERN_RADIUS = 2.1;

type Motion = { kind: 'step' | 'bump' | 'edge'; dir: Dir; from: Cell; t: number; length: number };

/**
 * The rules of one garden. No rendering, no DOM, no wall clock: feed it inputs and `update(dt)`,
 * listen to `events`. Given the same spec, inputs and time steps it always plays out the same.
 */
export class GardenSession {
  readonly events = new Emitter<SessionEvents>();
  readonly maze: Maze;

  phase: Phase = 'ready';
  /** Seconds since the current phase began. */
  phaseTime = 0;
  cell: Cell;
  facing: Dir = 'up';
  /** Tiles visited this attempt, in order. */
  trail: Cell[] = [];
  steps = 0;
  bumps = 0;
  lightsLeft: number;
  seconds = 0;
  attempts = 1;
  /** Set by features: the walker stays on this tile for now. A step under way is finished. */
  held = false;

  private motion: Motion | null = null;
  private queued: Dir | null = null;
  private lanternT = 0;

  constructor(readonly spec: GardenSpec) {
    this.maze = generateMaze(spec);
    this.cell = { ...this.maze.start };
    this.trail = [this.cell];
    this.lightsLeft = spec.lights;
    this.facing = this.maze.blocked(this.cell, 'up') ? 'right' : 'up';
  }

  get canMove(): boolean {
    return this.phase === 'walk';
  }

  /** Seconds of the opening flash still to go. */
  get lookLeft(): number {
    return this.phase === 'look' ? Math.max(0, this.spec.flash - this.phaseTime) : 0;
  }

  get lanternUp(): boolean {
    return this.lanternT > 0;
  }

  get motionKind(): Motion['kind'] | null {
    return this.motion?.kind ?? null;
  }

  /** 0..1 through the current step or bump, 0 when standing still. */
  get motionProgress(): number {
    return this.motion ? Math.min(1, this.motion.t / this.motion.length) : 0;
  }

  /** Where the walker's feet are right now, in tiles. Tile centres are at .5. */
  get position(): Cell {
    const m = this.motion;
    if (!m) return { x: this.cell.x + 0.5, y: this.cell.y + 0.5 };
    const p = this.motionProgress;
    const reach = m.kind === 'step' ? p : 0.2 * Math.sin(Math.PI * Math.min(1, p * 1.15));
    return { x: m.from.x + 0.5 + DELTA[m.dir].x * reach, y: m.from.y + 0.5 + DELTA[m.dir].y * reach };
  }

  /** Try to walk one tile. During a step, one more input is remembered. */
  move(dir: Dir): void {
    if (!this.canMove) return;
    if (this.held) {
      this.events.emit('held', { dir });
      return;
    }
    if (this.motion) {
      this.queued = dir;
      return;
    }
    this.facing = dir;
    const from = this.cell;
    if (this.maze.blocked(from, dir)) {
      const run = this.maze.runAt(from, dir);
      this.motion = { kind: run ? 'bump' : 'edge', dir, from, t: 0, length: TIMING.bump };
      if (run) {
        this.bumps++;
        this.events.emit('bump', { cell: from, dir, run });
      } else {
        this.events.emit('edge', { cell: from, dir });
      }
      return;
    }
    const to = moved(from, dir);
    this.motion = { kind: 'step', dir, from, t: 0, length: TIMING.step };
    this.cell = to;
    this.steps++;
    this.trail.push(to);
    this.events.emit('step', { from, to, dir });
  }

  raiseLantern(): void {
    if (!this.canMove || this.lanternUp || !this.spec.lights) return;
    if (this.lightsLeft <= 0) {
      this.events.emit('lanternEmpty', {});
      return;
    }
    this.lightsLeft--;
    this.lanternT = TIMING.lantern;
    this.events.emit('lantern', { ...this.position, left: this.lightsLeft });
  }

  /** For hazards such as the moth: end this attempt. The garden begins again after a moment. */
  fail(by: string): void {
    if (this.phase !== 'walk') return;
    this.setPhase('caught');
    this.events.emit('caught', { by });
  }

  /** Start the same garden again from the first tile, with a fresh look and full lantern. */
  restart(): void {
    this.cell = { ...this.maze.start };
    this.trail = [this.cell];
    this.facing = this.maze.blocked(this.cell, 'up') ? 'right' : 'up';
    this.steps = this.bumps = this.seconds = this.lanternT = 0;
    this.lightsLeft = this.spec.lights;
    this.motion = this.queued = null;
    this.attempts++;
    this.setPhase('ready');
    this.events.emit('restart', {});
  }

  update(dt: number): void {
    this.phaseTime += dt;
    if (this.lanternT > 0) this.lanternT = Math.max(0, this.lanternT - dt);
    switch (this.phase) {
      case 'ready':
        if (this.phaseTime >= TIMING.ready) this.setPhase(this.spec.flash > 0 ? 'look' : 'walk');
        break;
      case 'look':
        if (this.phaseTime >= this.spec.flash) this.setPhase('walk');
        break;
      case 'walk':
        this.seconds += dt;
        this.advance(dt);
        break;
      case 'caught':
        if (this.phaseTime >= TIMING.caught) this.restart();
        break;
      case 'won':
        break;
    }
  }

  result(): GardenResult {
    const lightsUsed = this.spec.lights - this.lightsLeft;
    const stars: Stars = {
      door: this.phase === 'won',
      noBump: this.phase === 'won' && this.bumps === 0,
      noLantern: this.phase === 'won' && lightsUsed === 0,
    };
    return {
      gardenId: this.spec.id,
      stars,
      count: Number(stars.door) + Number(stars.noBump) + Number(stars.noLantern),
      steps: this.steps,
      bumps: this.bumps,
      lightsUsed,
      seconds: this.seconds,
    };
  }

  private advance(dt: number): void {
    const m = this.motion;
    if (!m) return;
    m.t += dt;
    if (m.t < m.length) return;
    this.motion = null;
    if (m.kind === 'step') {
      this.events.emit('arrive', { cell: this.cell });
      if (this.phase !== 'walk') return;
      if (sameCell(this.cell, this.maze.goal)) {
        this.queued = null;
        this.setPhase('won');
        this.events.emit('won', this.result());
        return;
      }
    }
    const next = this.queued;
    this.queued = null;
    // A step queued behind a bump would often be a second, accidental bump.
    if (next && !(m.kind !== 'step' && next === m.dir)) this.move(next);
  }

  private setPhase(phase: Phase): void {
    const from = this.phase;
    this.phase = phase;
    this.phaseTime = 0;
    if (phase !== 'walk') this.motion = this.queued = null;
    this.events.emit('phase', { phase, from });
  }
}
