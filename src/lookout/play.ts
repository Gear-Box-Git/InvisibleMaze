import type { App } from '../app/app';
import type { Game } from '../app/game';
import { type Ask, lampRadius, lookoutSpec, lookoutStars, type Message, Replay, type Side } from '../core/rules/lookout';
import type { GardenResult } from '../core/session';
import { LampControl, sharedWalk } from './controls';
import type { Link } from './link';
import { showLookoutResult, showLost } from './screens';
import { Tower } from './tower';

type Role = 'walker' | 'lookout' | 'both';
interface Round {
  n: number;
  level: number;
  seed: number;
  walker: Side;
}

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** A run of lookout gardens, played over a link or, without one, by two people at one screen. */
export class LookoutPlay {
  private round: Round | null = null;
  private game: Game | null = null;
  private replay: Replay | null = null;
  private changing = false;
  private over = false;
  /** Put away what belongs to the current garden but not to its Game. */
  private tidy: (() => void) | null = null;

  constructor(private app: App, private link: Link | null) {
    link?.events.on('message', (m) => this.hear(m));
    link?.events.on('joined', () => {
      // The host decides. After a break the garden begins again, so both screens agree.
      if (link.side === 'host' && this.round) this.begin({ ...this.round, n: this.round.n + 1 });
    });
    link?.events.on('left', () => {
      if (!this.game) return;
      this.game.paused = true;
      this.game.hud.visible = false;
      this.app.show(showLost(this.app, link.code, () => this.app.title()));
    });
  }

  /** Host, or one screen: open the first garden. */
  start(walker: Side): void {
    this.begin({ n: 1, level: 0, seed: newSeed(), walker });
  }

  private get role(): Role {
    if (!this.link) return 'both';
    return this.link.side === this.round!.walker ? 'walker' : 'lookout';
  }

  private begin(round: Round): void {
    if (this.over) return;
    this.round = round;
    if (this.link?.side === 'host') this.link.send({ t: 'start', ...round });
    const { app, link, role } = this;
    const spec = lookoutSpec(round.level, round.seed);
    this.changing = true;
    this.clear();
    const radius = lampRadius(round.level);
    const looks = role !== 'walker';
    let lamp: LampControl | null = null;
    let tower: Tower | null = null;
    const game = app.playOwn(spec, {
      input: role === 'walker',
      finished: (result) => this.finished(result),
      leave: () => !this.changing && this.end(),
      restart: () => {
        if (role === 'lookout') this.ask('restart');
        else this.game?.session.restart();
      },
      tick: (dt) => {
        // Before the camera and garden exist there is nothing to light.
        this.replay?.update(dt);
        lamp?.update(dt);
        // On the walker's screen the friend looks at the garden's middle: watching the lamp would give the way away.
        tower?.update(dt, lamp?.x ?? spec.width / 2, lamp?.z ?? -spec.height / 2);
      },
    });
    this.changing = false;
    this.game = game;
    const { session, view, hud } = game;

    tower = new Tower(view.theme, spec.width, spec.height, radius, looks);
    view.root.add(tower.root, ...tower.light);
    const t = tower;
    const layout = () => {
      t.place(innerWidth < innerHeight);
      app.stage.extraFrame = t.frame;
      app.stage.frameGarden(spec.width, spec.height);
      // On an upright shared screen the walker's pad covers the bottom, so lift the first tiles clear of it.
      if (role === 'both' && !game.session.over) app.stage.shift(0, innerWidth < innerHeight && matchMedia('(any-pointer: coarse)').matches ? -0.09 : 0);
    };
    layout();
    addEventListener('resize', layout);
    const tidies = [() => removeEventListener('resize', layout), () => (app.stage.extraFrame = [])];

    const active = () => !game.paused;
    if (looks) {
      lamp = new LampControl(app.stage, spec.width, spec.height, active, role === 'lookout');
      const l = lamp;
      let follow = () => {};
      const light = () => {
        const reveal = view.walls.addReveal(l.x, l.z, radius, 1);
        follow = () => {
          reveal.x = l.x;
          reveal.z = l.z;
        };
      };
      light();
      // Starting again clears every light on the walls, so put ours back.
      session.events.on('restart', light);
      const update = l.update.bind(l);
      l.update = (dt) => {
        update(dt);
        follow();
      };
      tidies.push(() => l.dispose());
    }
    if (role === 'both') tidies.push(sharedWalk(app.ui, session, active));
    if (role === 'lookout') this.replay = new Replay(session);
    if (role === 'walker' && link) {
      for (const type of ['step', 'bump', 'edge'] as const) session.events.on(type, ({ dir }) => link.send({ t: 'act', n: round.n, dir }));
      session.events.on('restart', () => link.send({ t: 'restart', n: round.n }));
    }
    tower.update(0, lamp?.x ?? spec.width / 2, lamp?.z ?? -spec.height / 2);
    const coarse = matchMedia('(pointer: coarse)').matches;
    hud.say(
      {
        walker: 'You can’t see the walls, but your friend can. Ask which way to go.',
        lookout: `${coarse ? 'Drag' : 'Move the mouse'} to shine the lamp. Tell your friend which way to walk.`,
        both: 'Lookout, shine the lamp and talk. Walker, eyes shut!',
      }[role],
      8,
    );
    this.tidy = () => tidies.forEach((f) => f());
  }

  private finished(result: GardenResult): void {
    const { app, game, round } = this;
    if (!game || !round) return;
    game.hud.visible = false;
    app.makeRoom();
    app.show(
      showLookoutResult(app, {
        stars: lookoutStars(result, game.session.trail),
        bumps: result.bumps,
        role: this.role,
        choose: (what) => this.ask(what),
        leave: () => app.title(),
      }),
    );
  }

  /** Either player may choose what comes next. The host carries it out, or the walker for a restart. */
  private ask(what: Ask): void {
    if (this.link && (what === 'restart' || this.link.side === 'guest')) this.link.send({ t: 'ask', n: this.round!.n, what });
    else this.decide(what);
  }

  private decide(what: Ask): void {
    const r = this.round!;
    if (what === 'restart') {
      if (this.role !== 'lookout') this.game?.restart();
    } else if (this.link?.side === 'guest') {
      return;
    } else if (what === 'again') this.begin({ ...r, n: r.n + 1 });
    else {
      const walker = what === 'swap' ? (r.walker === 'host' ? 'guest' : 'host') : r.walker;
      this.begin({ n: r.n + 1, level: r.level + 1, seed: newSeed(), walker });
    }
  }

  private hear(m: Message): void {
    if (m.t === 'start') {
      if (this.link?.side === 'guest') this.begin({ n: m.n, level: m.level, seed: m.seed, walker: m.walker });
      return;
    }
    if (!this.round || m.n !== this.round.n) return;
    if (m.t === 'act') this.replay?.act(m.dir);
    else if (m.t === 'restart') this.replay?.restart();
    else this.decide(m.what);
  }

  private clear(): void {
    this.tidy?.();
    this.tidy = null;
    this.replay = null;
    this.game = null;
  }

  /** Left for good: close the line and forget the link in the address. */
  private end(): void {
    if (this.over) return;
    this.over = true;
    this.clear();
    this.link?.close();
    forgetAddress();
  }
}

export function forgetAddress(): void {
  const u = new URL(location.href);
  if (!u.searchParams.has('lookout')) return;
  u.searchParams.delete('lookout');
  history.replaceState(null, '', u);
}
