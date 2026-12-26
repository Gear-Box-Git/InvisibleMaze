import { Sfx } from '../audio/sfx';
import { GARDENS, gardenById, nextGarden } from '../content/gardens';
import type { GardenSpec } from '../core/spec';
import { Stage } from '../render/stage';
import { showResult } from '../ui/screens/result';
import { showTitle } from '../ui/screens/title';
import { Game } from './game';
import { Progress } from './progress';

/** A screen puts its elements in the UI root and returns a function that removes them. */
export type CloseScreen = () => void;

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
    const id = new URLSearchParams(location.search).get('garden');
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

  private load(spec: GardenSpec): void {
    this.game?.dispose();
    this.game = new Game(spec, this.stage, this.sfx, this.ui, {
      onMenu: () => this.title(),
      onFinished: (result) => {
        this.progress.record(result);
        this.game!.hud.visible = false;
        this.aside(-0.13, -0.14);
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
