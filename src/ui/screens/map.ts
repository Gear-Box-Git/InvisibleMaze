import type { App, CloseScreen } from '../../app/app';
import { CHAPTERS } from '../../content/gardens';
import { countStars, opener, wayIn } from '../../core/campaign';
import type { Chapter } from '../../core/spec';
import type { GardenMap } from '../../render/gardenMap';
import { h } from '../dom';
import { backIcon, lockIcon, starIcon } from '../icons';
import { menuKeys } from '../keys';

/** The gardens of one place, each a button lying over its island. */
export function showMap(app: App, map: GardenMap, chapter: Chapter): CloseScreen {
  const { progress } = app;
  const click = (fn: () => void) => () => {
    app.sfx.click();
    fn();
  };
  const here = app.current;
  const shut = !app.isPlaceOpen(chapter);
  const how = (id: string) => shut ? wayIn(CHAPTERS, progress.finished, chapter) : `Finish “${opener(chapter, id)?.name}” to open this garden.`;
  const line = h('p', { role: 'status' }, shut ? how('') : chapter.blurb);

  const gardens = chapter.gardens.map((g) => {
    const s = progress.stars(g.id);
    const n = countStars(s);
    const open = app.isOpen(g);
    const label = open ? `${g.name}, ${n} of 3 stars` : `${g.name}, closed`;
    return h('button.isle', {
      type: 'button',
      'aria-label': label,
      'aria-disabled': !open && 'true',
      class: open ? '' : 'shut',
      onclick: () => {
        if (open) return click(() => app.play(g))();
        app.sfx.empty();
        line.textContent = how(g.id);
      },
    }, h('span.tag', {},
      h('span', {}, g.name),
      open
        ? h('span.row', { html: [s.door, s.noBump, s.noLantern].map(starIcon).join('') })
        : h('span.row', { html: lockIcon })));
  });

  const root = h('main.map', {},
    ...gardens,
    h('header', {},
      h('button.round', { type: 'button', 'aria-label': 'Back to the world map', html: backIcon, onclick: click(() => app.worldMap(chapter)) }),
      h('div', {}, h('h1', {}, chapter.name), line, h('p.sum', { html: starIcon(true) }, `${progress.total(chapter.gardens)} of ${chapter.gardens.length * 3}`))),
  );
  app.ui.append(root);
  map.onFrame = () => gardens.forEach((el, i) => {
    const b = map.box(i);
    Object.assign(el.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  });
  map.onFrame();
  const at = chapter.gardens.indexOf(here);
  (gardens[at] ?? gardens[0]!).focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.worldMap(chapter));
  return () => {
    stop();
    root.remove();
  };
}
