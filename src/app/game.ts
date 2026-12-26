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
}

/** One garden being played: rules, picture, features, HUD, sound and input, wired together. */
export class Game {
  readonly session: GardenSession;
  readonly view: GardenView;
  readonly hud: Hud;
  paused = false;
  private input: Input;
  private features: FeatureInstance[];
  private unbindSounds: () => void;
  private reported = false;

  constructor(readonly spec: GardenSpec, stage: Stage, sfx: Sfx, uiRoot: HTMLElement, private handlers: GameHandlers) {
    this.session = new GardenSession(spec);
    this.view = new GardenView(stage, this.session);
    this.hud = new Hud(uiRoot, this.session, {
      onLantern: () => this.session.raiseLantern(),
      onRestart: () => this.restart(),
      onMenu: () => handlers.onMenu(),
    });
    this.input = new Input(this.session, stage, {
      onRestart: () => this.restart(),
      onMenu: () => handlers.onMenu(),
    });
    this.unbindSounds = bindSessionSounds(this.session, sfx);
    const ctx = { spec, session: this.session, view: this.view, hud: this.hud, sfx };
    this.features = FEATURES.filter((f) => f.applies(spec)).map((f) => f.start(ctx));
  }

  restart(): void {
    if (this.paused || this.session.phase === 'won' || this.session.phase === 'ready') return;
    this.session.restart();
  }

  update(dt: number): void {
    if (this.paused) return;
    this.input.update(dt);
    this.session.update(dt);
    for (const f of this.features) f.update?.(dt);
    this.view.update(dt);
    this.hud.update();
    if (this.session.over && !this.reported && this.session.phaseTime >= RESULT_DELAY) {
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
