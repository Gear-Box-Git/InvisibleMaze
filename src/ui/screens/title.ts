import type { App, CloseScreen } from '../../app/app';
import { MODES } from '../../app/modes';
import { CHAPTERS, GARDENS } from '../../content/gardens';
import { chapterOf, countDone } from '../../core/campaign';
import { h } from '../dom';
import { menuKeys } from '../keys';

export function showTitle(app: App): CloseScreen {
  const next = app.current;
  const { progress } = app;
  // One place at a time: the size of the whole world would only look like work.
  const place = chapterOf(CHAPTERS, next.id)!;
  const fresh = !GARDENS.some((g) => progress.finished(g.id));
  const all = GARDENS.every((g) => progress.finished(g.id));
  const button = (label: string, go: () => void, kind: 'button' | 'button.primary' | 'button.quiet' = 'button') =>
    h(kind, { type: 'button', onclick: () => { app.sfx.unlock(); app.sfx.click(); go(); } }, label);
  const play = all
    ? button('Choose a garden', () => app.worldMap(), 'button.primary')
    : button(fresh ? 'Play' : `Continue: ${next.name}`, () => app.play(next), 'button.primary');
  const root = h('main.title', {},
    h('h1', {}, 'Invisible Maze'),
    h('p', {}, fresh
      ? 'You see the walls for three seconds. Then they vanish, but they are still there.'
      : all
        ? `You have walked every garden and found ${progress.total(GARDENS)} of ${GARDENS.length * 3} stars.`
        : `${place.name}: ${countDone(place, progress.finished)} of ${place.gardens.length} gardens walked.`),
    play,
    h('div.actions', {},
      !all && button('World map', () => app.worldMap()),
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
