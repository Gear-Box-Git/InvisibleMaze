import type { App, CloseScreen } from '../../app/app';
import type { GardenResult } from '../../core/session';
import { h } from '../dom';
import { starIcon } from '../icons';

export function showResult(app: App, r: GardenResult, go: { again(): void; next?: () => void }): CloseScreen {
  const click = (fn: () => void) => () => {
    app.sfx.click();
    fn();
  };
  const stars = [
    [r.stars.door, 'Reached the door'],
    [r.stars.noBump, r.bumps ? `Bumped ${r.bumps === 1 ? 'once' : `${r.bumps} times`}` : 'Never bumped'],
    [r.stars.noLantern, r.lightsUsed ? `Used ${r.lightsUsed} ${r.lightsUsed === 1 ? 'light' : 'lights'}` : 'No lantern needed'],
  ] as const;
  const primary = go.next
    ? h('button.primary', { type: 'button', onclick: click(go.next) }, 'Next garden')
    : h('button.primary', { type: 'button', onclick: click(() => app.title()) }, 'Back to the start');
  const root = h('section.result', { 'aria-label': 'Garden finished' },
    h('h2', {}, r.count === 3 ? 'Perfect walk' : 'You found the door'),
    h('ul.stars', {}, ...stars.map(([on, label], i) =>
      h('li', { style: `--i:${i}`, class: on ? 'won' : '' }, h('span.star', { html: starIcon(on) }), label))),
    h('div.actions', {}, primary, h('button', { type: 'button', onclick: click(go.again) }, 'Play again')),
  );
  app.ui.append(root);
  const timers = stars.map(([on], i) => setTimeout(() => on && app.sfx.star(i), 250 + i * 180));
  primary.focus({ preventScroll: true });
  return () => {
    timers.forEach(clearTimeout);
    root.remove();
  };
}
