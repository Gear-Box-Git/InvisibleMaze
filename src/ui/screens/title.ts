import type { App, CloseScreen } from '../../app/app';
import { MODES } from '../../app/modes';
import { GARDENS } from '../../content/gardens';
import { h } from '../dom';
import { menuKeys } from '../keys';

export function showTitle(app: App): CloseScreen {
  const next = app.current;
  const { progress } = app;
  const fresh = !GARDENS.some((g) => progress.finished(g.id));
  const all = GARDENS.every((g) => progress.finished(g.id));
  const button = (label: string, go: () => void, kind: 'button' | 'button.primary' | 'button.quiet' = 'button') =>
    h(kind, { type: 'button', onclick: () => { app.sfx.unlock(); app.sfx.click(); go(); } }, label);
  const play = all
    ? button('Choose a garden', () => app.gardenMap(), 'button.primary')
    : button(fresh ? 'Play' : `Continue: ${next.name}`, () => app.play(next), 'button.primary');
  const root = h('main.title', {},
    h('h1', {}, 'Invisible Maze'),
    h('p', {}, fresh
      ? 'You see the walls for three seconds. Then they vanish, but they are still there.'
      : `${progress.total(GARDENS)} of ${GARDENS.length * 3} stars found${all ? '. You have walked every garden.' : '.'}`),
    play,
    h('div.actions', {},
      !all && button('Garden map', () => app.gardenMap()),
      ...MODES.map((m) => button(m.label, () => m.open(app))),
    ),
    h('div.actions', {},
      button('How it works', () => app.guide(), 'button.quiet'),
      button('Settings', () => app.openSettings(() => app.title()), 'button.quiet'),
    ),
  );
  app.ui.append(root);
  play.focus({ preventScroll: true });
  const stop = menuKeys(root);
  return () => {
    stop();
    root.remove();
  };
}
