import type { App, CloseScreen } from '../../app/app';
import { MODES } from '../../app/modes';
import { GARDENS } from '../../content/gardens';
import { h } from '../dom';

export function showTitle(app: App): CloseScreen {
  const next = app.current;
  const fresh = !app.progress.finished(GARDENS[0]!.id);
  const play = h('button.primary', { type: 'button', onclick: () => { app.sfx.unlock(); app.sfx.click(); app.play(next); } }, fresh ? 'Play' : `Continue: ${next.name}`);
  const modes = MODES.map((m) => h('button', { type: 'button', onclick: () => { app.sfx.unlock(); app.sfx.click(); m.open(app); } }, m.label));
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = h('main.title', {},
    h('h1', {}, 'Invisible Maze'),
    h('p', {}, 'You see the walls for three seconds. Then they vanish, but they are still there.'),
    play,
    modes.length > 0 && h('div.actions', {}, ...modes),
    h('p.keys', {}, touch ? 'Swipe to walk, or tap a tile next to you.' : 'Arrow keys or WASD to walk. Space raises the lantern.'),
  );
  app.ui.append(root);
  play.focus({ preventScroll: true });
  return () => root.remove();
}
