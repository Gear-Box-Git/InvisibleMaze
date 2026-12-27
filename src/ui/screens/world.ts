import type { App, CloseScreen } from '../../app/app';
import { CHAPTERS } from '../../content/gardens';
import { countDone, wayIn } from '../../core/campaign';
import type { Chapter } from '../../core/spec';
import type { WorldMap } from '../../render/worldMap';
import { h } from '../dom';
import { backIcon, lockIcon } from '../icons';
import { menuKeys } from '../keys';

/** Every place, each a button lying over its island. One dot for each garden there. */
export function showWorld(app: App, map: WorldMap, here: Chapter): CloseScreen {
  const { finished } = app.progress;
  const click = (fn: () => void) => () => {
    app.sfx.click();
    fn();
  };
  const tell = (c: Chapter) => {
    const text = app.isPlaceOpen(c) ? c.blurb : wayIn(CHAPTERS, finished, c);
    if (line.textContent === c.name + text) return;
    line.replaceChildren(h('b', {}, c.name), text);
  };
  const line = h('p', { role: 'status' });

  const places = CHAPTERS.map((c) => {
    const open = app.isPlaceOpen(c);
    const n = countDone(c, finished);
    const all = c.gardens.length;
    return h('button.isle', {
      type: 'button',
      'aria-label': open ? `${c.name}, ${n} of ${all} gardens` : `${c.name}, closed`,
      'aria-disabled': !open && 'true',
      class: open ? '' : 'shut',
      onfocus: () => tell(c),
      onpointerenter: () => tell(c),
      onclick: () => {
        if (open) return click(() => app.gardenMap(c))();
        app.sfx.empty();
        tell(c);
      },
    }, h('span.tag', { class: n === all ? 'done' : '' },
      h('span', {}, c.name),
      open
        ? h('span.pips', {}, ...c.gardens.map((g) => h('i', { class: finished(g.id) ? 'on' : '' })))
        : h('span.row', { html: lockIcon })));
  });

  const root = h('main.map.world', {},
    ...places,
    h('header', {},
      h('button.round', { type: 'button', 'aria-label': 'Back to the start', html: backIcon, onclick: click(() => app.title()) }),
      h('div', {}, h('h1', {}, 'World map'), line)),
  );
  app.ui.append(root);
  map.onFrame = () => places.forEach((el, i) => {
    const b = map.box(i);
    Object.assign(el.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  });
  map.onFrame();
  tell(here);
  places[CHAPTERS.indexOf(here)]!.focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.title());
  return () => {
    stop();
    root.remove();
  };
}
