import { Vector3 } from 'three';
import { Sfx } from '../audio/sfx';
import { CHAPTERS, GARDENS, gardenById } from '../content/gardens';
import { chapterOf, isOpen, isPlaceOpen, upNext } from '../core/campaign';
import type { GardenResult } from '../core/session';
import { type Chapter, type GardenSpec, MOOD } from '../core/spec';
import { GardenMap } from '../render/gardenMap';
import type { SeaMap } from '../render/seaMap';
import { Stage } from '../render/stage';
import { WorldMap } from '../render/worldMap';
import { showGuide } from '../ui/screens/guide';
import { showMap } from '../ui/screens/map';
import { showPause } from '../ui/screens/pause';
import { showResult } from '../ui/screens/result';
import { showSettings } from '../ui/screens/settings';
import { showTitle } from '../ui/screens/title';
import { showWorld } from '../ui/screens/world';
import { Game, type GameHandlers } from './game';
import { MODES } from './modes';
import { Progress } from './progress';
import { Settings } from './settings';

/** A screen puts its elements in the UI root and returns a function that removes them. */
export type CloseScreen = () => void;

/** How a garden outside the campaign is run, such as the daily maze. */
export interface OwnGame {
  /** The walker has gone through the door. */
  finished(result: GardenResult): void;
  /** The garden goes away, finished or not and by whatever route. Called once. */
  leave?(): void;
  /** false: one attempt only, so nothing offers to start again. */
  canRestart?: boolean;
  /** Called instead of starting again at once. */
  restart?(): void;
  /** false: arrows, swipes and Space are left to you. Esc and R still work. */
  input?: boolean;
  /** Each frame just before the garden moves on, also while it is paused. */
  tick?(dt: number): void;
}

/** Owns what lives as long as the page: stage, sound, progress. Moves between screens and gardens. */
export class App {
  readonly stage: Stage;
  readonly sfx = new Sfx();
  readonly progress = new Progress();
  readonly settings = new Settings((v) => {
    this.sfx.volume = v.sounds;
    this.sfx.musicVolume = v.music;
  });
  game: Game | null = null;
  map: SeaMap | null = null;
  /** The title screen is showing, so there is nothing to go back to. */
  atTitle = false;
  /** For a screen that moves with the game's clock. */
  onUpdate: ((dt: number) => void) | null = null;
  private closeScreen: CloseScreen | null = null;
  /** The garden standing still behind the title. */
  private backdrop: Game | null = null;
  private own: OwnGame | null = null;

  constructor(canvas: HTMLCanvasElement, readonly ui: HTMLElement) {
    this.stage = new Stage(canvas);
    for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => this.sfx.unlock());
    document.addEventListener('visibilitychange', () => {
      // Only the campaign: the lookout may run in two windows on one computer.
      if (document.hidden && this.game && gardenById(this.game.spec.id)) this.pause();
    });
  }

  start(): void {
    const params = new URLSearchParams(location.search);
    if (MODES.some((m) => m.openFromUrl?.(this, params))) return;
    const mode = MODES.find((m) => m.id === params.get('mode'));
    if (mode) return mode.open(this);
    const id = params.get('garden');
    const direct = id ? gardenById(id) : undefined;
    if (direct) this.play(direct);
    else this.title();
  }

  /** The garden to go on with. */
  get current(): GardenSpec {
    const { finished, last } = this.progress;
    return upNext(CHAPTERS, finished, last) ?? gardenById(last ?? '') ?? GARDENS[0]!;
  }

  isOpen(spec: GardenSpec): boolean {
    return isOpen(CHAPTERS, this.progress.finished, spec.id);
  }

  isPlaceOpen(chapter: Chapter): boolean {
    return isPlaceOpen(CHAPTERS, this.progress.finished, chapter);
  }

  title(): void {
    if (!this.backdrop || this.backdrop !== this.game) {
      this.show(null);
      this.backdrop = this.load(this.current, {});
      this.backdrop.paused = true;
      this.beside(this.current);
    }
    this.show(showTitle(this));
    this.atTitle = true;
  }

  /** All places at once, each with its own garden map. */
  worldMap(here: Chapter = chapterOf(CHAPTERS, this.current.id)!): void {
    this.show(null);
    this.clear();
    this.stage.shift(0, innerHeight <= 480 ? -0.03 : 0);
    this.ui.dataset.theme = 'day';
    const map = new WorldMap(this.stage, CHAPTERS, { open: (c) => this.isPlaceOpen(c), here });
    this.map = map;
    this.show(showWorld(this, map, here));
  }

  /** The gardens of one place. Default: where the player is. */
  gardenMap(chapter: Chapter = chapterOf(CHAPTERS, this.current.id)!): void {
    this.show(null);
    this.clear();
    this.stage.shift(0, innerHeight <= 480 ? -0.03 : 0);
    this.ui.dataset.theme = MOOD[chapter.theme];
    const map = new GardenMap(this.stage, chapter, {
      open: (g) => this.isOpen(g),
      finished: (g) => this.progress.finished(g.id),
      here: this.current,
    }, CHAPTERS.indexOf(chapter));
    this.map = map;
    this.show(showMap(this, map, chapter));
  }

  guide(): void {
    this.show(showGuide(this));
  }

  openSettings(back: () => void, canErase = true): void {
    this.show(showSettings(this, back, canErase));
  }

  play(spec: GardenSpec): void {
    this.show(null);
    this.stage.shift(0, 0);
    this.progress.last = spec.id;
    this.load(spec, {
      canRestart: true,
      finished: (result) => {
        const wasOpen = new Set(CHAPTERS.filter((c) => this.isPlaceOpen(c)));
        const chapter = chapterOf(CHAPTERS, spec.id)!;
        const { gardens } = chapter;
        const wasDone = gardens.every((g) => this.progress.finished(g.id));
        const allBefore = GARDENS.every((g) => this.progress.finished(g.id));
        this.progress.record(result);
        // Onwards within this place; from its last garden back to one that was skipped.
        const next = gardens[gardens.indexOf(spec) + 1] ?? gardens.find((g) => !this.progress.finished(g.id));
        this.makeRoom();
        this.show(
          showResult(this, result, {
            again: () => this.play(spec),
            next: next && (() => this.play(next)),
            chapter,
            opened: CHAPTERS.filter((c) => this.isPlaceOpen(c) && !wasOpen.has(c)),
            placeDone: !wasDone && gardens.every((g) => this.progress.finished(g.id)),
            allDone: !allBefore && GARDENS.every((g) => this.progress.finished(g.id)),
          }),
        );
      },
    });
  }

  /** Play a garden that is not part of the campaign. Saves nothing. */
  playOwn(spec: GardenSpec, own: OwnGame): Game {
    this.show(null);
    this.stage.shift(0, 0);
    const game = this.load(spec, {
      canRestart: own.canRestart !== false,
      restart: own.restart && (() => own.restart!()),
      input: own.input,
      finished: (r) => own.finished(r),
    });
    this.own = own;
    return game;
  }

  /** A garden that plays by script behind a screen, in silence. */
  demo(spec: GardenSpec): Game {
    const game = this.load(spec, { sfx: new Sfx() });
    game.input.enabled = false;
    this.beside(spec);
    return game;
  }

  /** Stop the garden being played and offer the way out. */
  pause(): void {
    const game = this.game;
    if (!game || this.closeScreen || game.session.over) return;
    game.paused = true;
    const panel = () => this.show(showPause(this, {
      resume: () => {
        this.show(null);
        game.paused = false;
      },
      restart: game.canRestart ? () => {
        this.show(null);
        game.paused = false;
        game.restart();
      } : undefined,
      settings: () => this.openSettings(panel, false),
      map: gardenById(game.spec.id) && (() => this.gardenMap(chapterOf(CHAPTERS, game.spec.id))),
      about: chapterOf(CHAPTERS, game.spec.id)?.blurb,
      leave: () => this.title(),
    }));
    panel();
  }

  update(dt: number): void {
    this.onUpdate?.(dt);
    this.own?.tick?.(dt);
    this.game?.update(dt);
    this.map?.update(dt);
    this.stage.update(dt);
  }

  /** Replace the screen that is showing. Pass the function that removes the new one, or null for none. */
  show(close: CloseScreen | null): void {
    const old = this.closeScreen;
    this.closeScreen = close;
    this.atTitle = false;
    old?.();
  }

  /** Slide the garden out from under a result panel. */
  makeRoom(): void {
    this.aside(-0.13, -0.14);
  }

  private load(spec: GardenSpec, run: Pick<GameHandlers, 'canRestart' | 'restart' | 'input'> & { finished?(r: GardenResult): void; sfx?: Sfx }): Game {
    this.clear();
    const game = (this.game = new Game(spec, this.stage, run.sfx ?? this.sfx, this.ui, {
      canRestart: !!run.canRestart,
      restart: run.restart,
      input: run.input,
      onMenu: () => this.pause(),
      onFinished: (result) => {
        game.hud.visible = false;
        run.finished?.(result);
      },
    }));
    this.ui.dataset.theme = MOOD[spec.theme];
    game.hud.visible = !!run.finished;
    game.view.update(0);
    return game;
  }

  /** Fit the garden in the space next to the title panel: right of it on wide screens, above it on tall ones. */
  private beside({ width, height }: GardenSpec): void {
    if (innerWidth <= innerHeight) return this.stage.shift(0, -0.21);
    this.stage.shift(0, 0);
    // The panel takes a larger share of a phone on its side, and a slightly larger one of a tablet.
    const tablet = innerHeight > 480 && matchMedia('(pointer: coarse)').matches;
    const reach = innerHeight <= 480 ? width * 0.8 + 2.4 : tablet ? width * 0.62 + 1.6 : width * 0.55 + 1;
    this.stage.extraFrame = [new Vector3(-0.3 - reach * 0.93, 0, -height - reach * 0.36)];
    this.stage.frameGarden(width, height);
  }

  private clear(): void {
    const own = this.own;
    this.own = null;
    if (own?.leave) {
      own.leave();
      this.show(null);
    }
    this.game?.dispose();
    this.map?.dispose();
    this.game = this.map = this.backdrop = null;
    this.stage.extraFrame = [];
  }

  /** Move the garden out from under a panel: sideways on wide screens, up on tall ones. */
  private aside(wide: number, tall: number): void {
    if (innerWidth > innerHeight) this.stage.shift(wide, 0);
    else this.stage.shift(0, tall);
  }
}
