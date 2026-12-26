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
  onFinished(result: GardenResult): void;
  onMenu(): void;
  /** False: this screen does not move the walker. */
  input?: boolean;
  tick?(dt: number): void;
  /** Instead of starting the session again. */
  onRestart?(): void;
}

/** One garden being played: rules, picture, features, HUD, sound and input, wired together. */
export class Game {
  readonly session: GardenSession;
  readonly view: GardenView;
  readonly hud: Hud;
  paused = false;
  private input: Input | null = null;
  private keys = new AbortController();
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
    const actions = {
      onRestart: () => this.restart(),
      onMenu: () => handlers.onMenu(),
    };
    if (handlers.input !== false) this.input = new Input(this.session, stage, actions);
    else
      addEventListener('keydown', (e) => {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === 'KeyR') actions.onRestart();
        else if (e.code === 'Escape') actions.onMenu();
      }, { signal: this.keys.signal });
    this.unbindSounds = bindSessionSounds(this.session, sfx);
    const ctx = { spec, session: this.session, view: this.view, hud: this.hud, sfx };
    this.features = FEATURES.filter((f) => f.applies(spec)).map((f) => f.start(ctx));
  }

  restart(): void {
    if (this.paused || this.session.phase === 'won' || this.session.phase === 'ready') return;
    if (this.handlers.onRestart) this.handlers.onRestart();
    else this.session.restart();
  }

  update(dt: number): void {
    this.handlers.tick?.(dt);
    if (this.paused) return;
    this.input?.update(dt);
    this.session.update(dt);
    for (const f of this.features) f.update?.(dt);
    this.view.update(dt);
    this.hud.update();
    if (this.session.phase === 'won' && !this.reported && this.session.phaseTime >= RESULT_DELAY) {
      this.reported = true;
      this.handlers.onFinished(this.session.result());
    }
  }

  dispose(): void {
    this.features.forEach((f) => f.dispose?.());
    this.input?.dispose();
    this.keys.abort();
    this.unbindSounds();
    this.hud.dispose();
    this.view.dispose();
    this.session.events.clear();
  }
}
