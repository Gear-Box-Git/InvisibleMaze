import type { App, CloseScreen } from '../../app/app';
import type { Game } from '../../app/game';
import { gardenById } from '../../content/gardens';
import type { Dir } from '../../core/grid';
import type { GardenSpec } from '../../core/spec';
import { h } from '../dom';
import { menuKeys } from '../keys';
import { controlsText } from './pause';

const PLAIN: GardenSpec = { id: 'guide', name: '', seed: 'court-1', width: 5, height: 5, turns: 5, openness: 0.4, flash: 0.01, lights: 3, theme: 'day' };

interface Page {
  title: string;
  text: string;
  spec: GardenSpec;
  /** Plays the page out: each yield waits that many seconds. The garden starts afresh when it ends. */
  script(g: Game): Generator<number>;
}

/** The way on from where the walker is, one step at a time. */
function* walk(g: Game, steps: number, pace = 0.42): Generator<number> {
  const path = g.session.maze.solve(g.session.cell) ?? [];
  for (let i = 1; i < path.length && i <= steps; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    g.session.move(b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'up' : 'down');
    yield pace;
  }
}

function* bump(g: Game): Generator<number> {
  const s = g.session;
  const dir = (['up', 'right', 'left', 'down'] as Dir[]).find((d) => s.maze.runAt(s.cell, d));
  if (dir) s.move(dir);
  yield 1.8;
}

const own = (id: string): GardenSpec => ({ ...gardenById(id)!, hint: undefined });

const PAGES: Page[] = [
  {
    title: 'Look',
    text: 'The walls flash up for a few seconds. You can’t move yet, so choose a route and keep it in your head.',
    spec: { ...PLAIN, flash: 3 },
    *script() { yield 5.2; },
  },
  {
    title: 'Walk',
    text: 'The walls vanish but stay solid. There is no clock, so think for as long as you like. Your footprints show where you have been.',
    spec: PLAIN,
    *script(g) { yield 1.8; yield* walk(g, 99); yield 1.7; },
  },
  {
    title: 'Bump',
    text: 'Walk into a wall and it rings, so you learn exactly where it is. It costs you the star for a clean run, nothing more.',
    spec: PLAIN,
    *script(g) { yield 1.8; for (let i = 0; i < 3; i++) { yield* bump(g); yield* walk(g, 2); } yield 0.8; },
  },
  {
    title: 'Light',
    text: 'Lost? Raise the lantern to see the walls near you for one second. You get three lights in each garden.',
    spec: PLAIN,
    *script(g) { yield 1.8; yield* walk(g, 3); for (let i = 0; i < 2; i++) { g.session.raiseLantern(); yield 1.5; yield* walk(g, 3); yield 0.5; } },
  },
  {
    title: 'Rain',
    text: 'Rain gardens have no flash. Wait for a shower, read the splashes along the tops of the walls, and move when it stops. Rain washes your footprints away.',
    spec: own('rain-1'),
    *script(g) { yield 9; yield* walk(g, 99, 0.6); yield 1.7; },
  },
  {
    title: 'The moth',
    text: 'At night your light wakes a giant moth, and it flies to where the light was. Light, look, and leave quickly. If it lands on you, it scares you out and the garden starts again. Bumps don’t wake it.',
    spec: { ...own('night-1'), flash: 0.01 },
    *script(g) { yield 1.8; yield* walk(g, 2); g.session.raiseLantern(); yield 1.1; yield* walk(g, 4, 0.3); yield 3.5; g.session.raiseLantern(); yield 7; },
  },
  {
    title: 'Further out',
    text: 'Every place on the world map has a trick of its own: wind, ice, bells, a cat on the walls and more. The first garden there shows you how it works. Finish two gardens in a place to open the next ones.',
    spec: own('cat-1'),
    *script(g) { yield 7; yield* walk(g, 99, 0.7); yield 1.7; },
  },
  {
    title: 'Stars',
    text: 'Each garden has three: one for reaching the door, one for never bumping, and one for never using the lantern. You can collect them over several tries.',
    spec: PLAIN,
    *script(g) { yield 1.8; yield* walk(g, 99, 0.3); yield 1.7; },
  },
];

/** How to play, shown by a walker who plays it out beside the words. */
export function showGuide(app: App): CloseScreen {
  let page = 0;
  let timer = 0;
  let play: Generator<number>;
  let game: Game;

  const title = h('h2', {});
  const text = h('p', {});
  const dots = h('div.dots', { 'aria-hidden': 'true' }, ...PAGES.map(() => h('i')));
  const click = (fn: () => void) => () => { app.sfx.click(); fn(); };
  const back = h('button', { type: 'button', onclick: click(() => turn(page - 1)) });
  const next = h('button.primary', { type: 'button', onclick: click(() => turn(page + 1)) });
  const root = h('main.title.guide', {}, h('div', { 'aria-live': 'polite' }, title, text), dots, h('div.actions', {}, next, back), h('p.keys', {}, controlsText()));

  const turn = (to: number) => {
    const p = PAGES[to];
    if (!p) return app.title();
    page = to;
    title.textContent = p.title;
    text.textContent = p.text;
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === to));
    back.textContent = to ? 'Back' : 'Close';
    next.textContent = to === PAGES.length - 1 ? 'Done' : 'Next';
    begin();
  };
  const begin = () => {
    game = app.demo(PAGES[page]!.spec);
    play = PAGES[page]!.script(game);
    timer = 0;
  };
  // Driven by the garden's own clock, so it keeps step with the picture.
  const tick = (dt: number) => {
    timer -= dt;
    if (timer > 0) return;
    const r = play.next();
    if (r.done) begin();
    else timer += r.value;
  };
  app.ui.append(root);
  turn(0);
  app.onUpdate = tick;
  next.focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.title());
  return () => {
    app.onUpdate = null;
    stop();
    root.remove();
  };
}
