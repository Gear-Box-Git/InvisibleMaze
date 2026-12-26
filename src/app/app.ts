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

/** How a mode outside the campaign wants its garden played. */
export interface OwnGarden {
  finished(result: GardenResult): void;
  /** The garden was left by any route. Called once. */
  leave?(): void;
  /** False: arrows and drags do not move the walker. */
  input?: boolean;
  /** Each frame, just before the session's update. */
  tick?(dt: number): void;
  /** Instead of starting the session again. */
  restart?(): void;
}

/** Owns what lives as long as the page: stage, sound, progress. Moves between screens and gardens. */
export class App {
  readonly stage: Stage;
  readonly sfx = new Sfx();
  readonly progress = new Progress();
  game: Game | null = null;
  private closeScreen: CloseScreen | null = null;
  private leaveOwn: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, readonly ui: HTMLElement) {
    this.stage = new Stage(canvas);
    for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => this.sfx.unlock());
  }

  start(): void {
    const params = new URLSearchParams(location.search);
    if (MODES.some((m) => m.openFromUrl?.(this, params))) return;
    const id = params.get('garden');
    const direct = id ? gardenById(id) : undefined;
    if (direct) this.play(direct);
    else this.title();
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
    this.show(showTitle(this));
  }

  play(spec: GardenSpec): void {
    this.show(null);
    this.stage.shift(0, 0);
    this.load(spec);
  }

  /** Play a garden outside the campaign. Saves no stars. */
  playOwn(spec: GardenSpec, own: OwnGarden): Game {
    this.show(null);
    this.stage.shift(0, 0);
    this.leaveCurrent();
    this.game = new Game(spec, this.stage, this.sfx, this.ui, {
      onMenu: () => this.title(),
      onFinished: own.finished,
      input: own.input,
      tick: own.tick,
      onRestart: own.restart,
    });
    this.leaveOwn = own.leave ?? null;
    this.game.view.update(0);
    return this.game;
  }

  private leaveCurrent(): void {
    const leave = this.leaveOwn;
    this.leaveOwn = null;
    this.game?.dispose();
    this.game = null;
    leave?.();
  }

  update(dt: number): void {
    this.game?.update(dt);
    this.stage.update(dt);
  }

  private load(spec: GardenSpec): void {
    this.leaveCurrent();
    this.game = new Game(spec, this.stage, this.sfx, this.ui, {
      onMenu: () => this.title(),
      onFinished: (result) => {
        this.progress.record(result);
        this.game!.hud.visible = false;
        this.makeRoom();
        this.show(
          showResult(this, result, {
            again: () => this.play(spec),
            next: nextGarden(spec.id) && (() => this.play(nextGarden(spec.id)!)),
          }),
        );
      },
    });
    this.game.view.update(0);
  }

  /** Slide the garden aside for a result panel. */
  makeRoom(): void {
    this.aside(-0.13, -0.14);
  }

  /** Move the garden out from under a panel: sideways on wide screens, up on tall ones. */
  private aside(wide: number, tall: number): void {
    if (innerWidth > innerHeight) this.stage.shift(wide, 0);
    else this.stage.shift(0, tall);
  }

  show(close: CloseScreen | null): void {
    this.closeScreen?.();
    this.closeScreen = close;
  }
}
