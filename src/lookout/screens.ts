import type { App, CloseScreen } from '../app/app';
import type { Ask, LookoutStars } from '../core/rules/lookout';
import { h } from '../ui/dom';
import { starIcon } from '../ui/icons';
import { menuKeys } from '../ui/keys';

/** Adds a panel to the page and returns the function that takes it away. Esc goes `back`. */
export function panel(app: App, back: (() => void) | undefined, ...children: Parameters<typeof h>[2][]): CloseScreen {
  const root = h('main.lookout-panel', {}, ...children);
  app.ui.append(root);
  root.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  const stop = menuKeys(root, back);
  return () => {
    stop();
    root.remove();
  };
}

export function button(app: App, label: string, fn: () => void, primary = false): HTMLButtonElement {
  return h(primary ? 'button.primary' : 'button', {
    type: 'button',
    'data-first': primary,
    onclick: () => {
      app.sfx.unlock();
      app.sfx.click();
      fn();
    },
  }, label);
}

export function showLookoutResult(
  app: App,
  r: { stars: LookoutStars; bumps: number; role: 'walker' | 'lookout' | 'both'; choose(what: Ask): void; leave(): void },
): CloseScreen {
  const { stars, bumps } = r;
  const all = stars.door && stars.noBump && stars.noDoubling;
  const rows = [
    [stars.door, 'Reached the door'],
    [stars.noBump, bumps ? `Bumped ${bumps === 1 ? 'once' : `${bumps} times`}` : 'Never bumped'],
    [stars.noDoubling, stars.noDoubling ? 'Never doubled back' : 'Doubled back'],
  ] as const;
  const next = button(app, 'Next garden', () => r.choose('next'), true);
  const root = h('section.result.lookout-result', { 'aria-label': 'Garden finished' },
    h('h2', {}, all ? 'Perfect teamwork' : r.role === 'lookout' ? 'You talked them home' : 'You found the door'),
    h('ul.stars', {}, ...rows.map(([on, label], i) =>
      h('li', { style: `--i:${i}`, class: on ? 'won' : '' }, h('span.star', { html: starIcon(on) }), label))),
    h('div.actions', {}, next,
      r.role !== 'both' && button(app, 'Next, swap places', () => r.choose('swap')),
      button(app, 'Play again', () => r.choose('again')),
      button(app, 'Leave', r.leave)),
  );
  app.ui.append(root);
  const timers = rows.map(([on], i) => setTimeout(() => on && app.sfx.star(i), 250 + i * 180));
  next.focus({ preventScroll: true });
  const stop = menuKeys(root);
  return () => {
    stop();
    timers.forEach(clearTimeout);
    root.remove();
  };
}

export function showLost(app: App, code: string, leave: () => void): CloseScreen {
  return panel(app, undefined,
    h('h2', {}, 'Your friend is away'),
    h('p', {}, 'The garden begins again as soon as they are back.'),
    h('div.code', {}, code),
    h('div.actions', {}, button(app, 'Leave', leave)),
  );
}
