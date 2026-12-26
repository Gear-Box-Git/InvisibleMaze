import { Sfx } from '../audio/sfx';
import { GARDENS, gardenById, nextGarden } from '../content/gardens';
import type { GardenResult } from '../core/session';
import type { GardenSpec } from '../core/spec';
import { Stage } from '../render/stage';
import { showResult } from '../ui/screens/result';
import { showTitle } from '../ui/screens/title';
import { Game } from './game';
import { MODES } from './modes';
import { Progress } from './progress';

/** A screen puts its elements in the UI root and returns a function that removes them. */
export type CloseScreen = () => void;

export interface OwnGarden {
  finished(result: GardenResult): void;
  /** The player leaves before the end. Goes to the title screen when left out. */
  leave?(): void;
  /** false hides every way to start again. */
  canRestart?: boolean;
}

/** Owns what lives as long as the page: stage, sound, progress. Moves between screens and gardens. */
export class App {
  readonly stage: Stage;
  readonly sfx = new Sfx();
  readonly progress = new Progress();
  game: Game | null = null;
  private closeScreen: CloseScreen | null = null;

  constructor(canvas: HTMLCanvasElement, readonly ui: HTMLElement) {
    this.stage = new Stage(canvas);
    for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => this.sfx.unlock());
  }

  start(): void {
    const params = new URLSearchParams(location.search);
    const mode = MODES.find((m) => m.id === params.get('mode'));
    const id = params.get('garden');
    const direct = id ? gardenById(id) : undefined;
    if (direct) this.play(direct);
    else {
      this.title();
      mode?.open(this);
    }
  }

  /** The first garden whose door has not been reached. */
  get current(): GardenSpec {
    return GARDENS.find((g) => !this.progress.finished(g.id)) ?? GARDENS[0]!;
  }

  title(): void {
    this.load(this.current);
    this.game!.paused = true;
    this.game!.hud.visible = false;
    this.aside(0.17, -0.12);
    this.screen(showTitle(this));
  }

  play(spec: GardenSpec): void {
    this.screen(null);
    this.stage.shift(0, 0);
    this.load(spec);
  }

  update(dt: number): void {
    this.game?.update(dt);
    this.stage.update(dt);
  }

  /** Play a garden outside the campaign. Saves no stars. */
  playOwn(spec: GardenSpec, own: OwnGarden): Game {
    this.screen(null);
    this.stage.shift(0, 0);
    this.load(spec, own);
    return this.game!;
  }

  /** Replace the current screen. `close` removes yours. */
  show(close: CloseScreen): void {
    this.screen(close);
  }

  /** Slide the garden aside for a result panel. */
  makeRoom(): void {
    this.game!.hud.visible = false;
    this.aside(-0.13, -0.14);
  }

  private load(spec: GardenSpec, own?: OwnGarden): void {
    this.game?.dispose();
    this.game = new Game(spec, this.stage, this.sfx, this.ui, {
      onMenu: () => (own?.leave ? own.leave() : this.title()),
      onFinished: (result) => {
        if (own) return own.finished(result);
        this.progress.record(result);
        this.makeRoom();
        this.screen(
          showResult(this, result, {
            again: () => this.play(spec),
            next: nextGarden(spec.id) && (() => this.play(nextGarden(spec.id)!)),
          }),
        );
      },
    });
    this.game.view.update(0);
  }

  /** Move the garden out from under a panel: sideways on wide screens, up on tall ones. */
  private aside(wide: number, tall: number): void {
    if (innerWidth > innerHeight) this.stage.shift(wide, 0);
    else this.stage.shift(0, tall);
  }

  private screen(close: CloseScreen | null): void {
    this.closeScreen?.();
    this.closeScreen = close;
  }
}
