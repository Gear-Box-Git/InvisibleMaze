import type { App, CloseScreen } from '../../app/app';
import { CHAPTERS, GARDENS } from '../../content/gardens';
import { countStars, opener } from '../../core/campaign';
import type { Chapter } from '../../core/spec';
import type { GardenMap } from '../../render/gardenMap';
import { h } from '../dom';
import { backIcon, lockIcon, starIcon } from '../icons';
import { menuKeys } from '../keys';

/** One chapter of gardens, each a button lying over its island. */
export function showMap(app: App, map: GardenMap, chapter: Chapter): CloseScreen {
  const { progress } = app;
  const click = (fn: () => void) => () => {
    app.sfx.click();
    fn();
  };
  const here = app.current;
  const how = (id: string) => `Finish “${opener(GARDENS, id)?.name}” to open this garden.`;
  const shut = !app.isOpen(chapter.gardens[0]!);
  const line = h('p', { role: 'status' }, shut ? how(chapter.gardens[0]!.id).replace('this garden', 'this chapter') : chapter.blurb);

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

  const tabs = CHAPTERS.map((c) => {
    const open = app.isOpen(c.gardens[0]!);
    return h('button', {
      type: 'button',
      class: open ? '' : 'shut',
      'aria-current': c === chapter && 'page',
      onclick: click(() => app.gardenMap(c)),
    }, h('span', {}, c.name), h('small', open ? {} : { html: lockIcon, 'aria-label': 'closed' }, open && `${progress.total(c.gardens)} of ${c.gardens.length * 3}`));
  });

  const root = h('main.map', {},
    ...gardens,
    h('header', {},
      h('button.round', { type: 'button', 'aria-label': 'Back to the start', html: backIcon, onclick: click(() => app.title()) }),
      h('div', {}, h('h1', {}, chapter.name), line)),
    h('nav.tabs', { 'aria-label': 'Chapters' }, ...tabs),
  );
  app.ui.append(root);
  map.onFrame = () => gardens.forEach((el, i) => {
    const b = map.box(i);
    Object.assign(el.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  });
  map.onFrame();
  const at = chapter.gardens.indexOf(here);
  (gardens[at] ?? tabs[CHAPTERS.indexOf(chapter)]!).focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.title());
  return () => {
    stop();
    root.remove();
  };
}
