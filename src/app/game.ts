import { bindSessionSounds } from '../audio/sessionSounds';
import type { Sfx } from '../audio/sfx';
import { type GardenResult, GardenSession } from '../core/session';
import type { GardenSpec } from '../core/spec';
import { FEATURES } from '../features';
import type { FeatureInstance } from '../features/feature';
import { GardenView } from '../render/gardenView';
import type { Stage } from '../render/stage';
import { Hud } from '../ui/hud';
import { Input } from './input';

/** The walker needs this long to go through the door before the result shows. */
const RESULT_DELAY = 1.9;

export interface GameHandlers {
  /** The door was reached, or the only attempt has ended. */
  onFinished(result: GardenResult): void;
  onMenu(): void;
  /** false: one attempt only. Default true. */
  canRestart?: boolean;
  /** false: arrows, swipes and Space do not reach the walker. */
  input?: boolean;
  /** Replaces starting the garden again, for a game that has to ask someone first. */
  restart?(): void;
}

/** One garden being played: rules, picture, features, HUD, sound and input, wired together. */
export class Game {
  readonly session: GardenSession;
  readonly view: GardenView;
  readonly hud: Hud;
  readonly input: Input;
  readonly canRestart: boolean;
  private stopped = false;
  private features: FeatureInstance[];
  private unbindSounds: () => void;
  private reported = false;

  constructor(readonly spec: GardenSpec, stage: Stage, sfx: Sfx, uiRoot: HTMLElement, private handlers: GameHandlers) {
    this.canRestart = handlers.canRestart !== false;
    this.session = new GardenSession(spec);
    this.view = new GardenView(stage, this.session);
    this.hud = new Hud(uiRoot, this.session, {
      onLantern: () => this.session.raiseLantern(),
      onRestart: this.canRestart ? () => this.restart() : undefined,
      onMenu: () => handlers.onMenu(),
    });
    this.input = new Input(this.session, stage, {
      walk: handlers.input,
      onRestart: () => this.restart(),
      onMenu: () => handlers.onMenu(),
    });
    this.unbindSounds = bindSessionSounds(this.session, sfx);
    const ctx = { spec, session: this.session, view: this.view, hud: this.hud, sfx };
    this.features = FEATURES.filter((f) => f.applies(spec)).map((f) => f.start(ctx));
  }

  get paused(): boolean {
    return this.stopped;
  }

  /** While paused the walls are out of sight, so a pause can't be used to study them. */
  set paused(v: boolean) {
    this.stopped = v;
    this.input.enabled = !v;
    this.hud.visible = !v;
    this.view.walls.root.visible = !v;
  }

  restart(): void {
    if (!this.canRestart || this.paused || this.session.phase === 'won' || this.session.phase === 'ready') return;
    if (this.handlers.restart) this.handlers.restart();
    else this.session.restart();
  }

  update(dt: number): void {
    if (this.paused) return;
    this.input.update(dt);
    this.session.update(dt);
    for (const f of this.features) f.update?.(dt);
    this.view.update(dt);
    this.hud.update();
    const delay = this.session.phase === 'caught' ? this.session.caughtTime : RESULT_DELAY;
    if (this.session.over && !this.reported && this.session.phaseTime >= delay) {
      this.reported = true;
      this.handlers.onFinished(this.session.result());
    }
  }

  dispose(): void {
    this.features.forEach((f) => f.dispose?.());
    this.input.dispose();
    this.unbindSounds();
    this.hud.dispose();
    this.view.dispose();
    this.session.events.clear();
  }
}
