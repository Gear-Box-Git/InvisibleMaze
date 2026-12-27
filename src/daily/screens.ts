import type { App, CloseScreen } from '../app/app';
import { dailyGarden, dayName, minutesToNext } from '../core/rules/daily';
import type { GardenResult } from '../core/session';
import { MOOD } from '../core/spec';
import { h } from '../ui/dom';
import { starIcon } from '../ui/icons';
import { menuKeys } from '../ui/keys';
import './daily.css';
import { dailyLog } from './log';
import { showShare } from './share';

const KIND = {
  day: 'The walls show for three seconds.',
  rain: 'No flash today. Showers trace the walls.',
  night: 'Three seconds, and your light brings the moth.',
};

export function showDailyIntro(app: App, day: string, start: () => void): CloseScreen {
  const spec = dailyGarden(day);
  const go = h('button.primary', { type: 'button', onclick: click(app, start) }, dailyLog.begun(day) ? 'Carry on' : 'Start');
  const root = h('main.daily.daily-intro', { 'aria-label': 'Daily maze' },
    h('h1', {}, 'Daily maze'),
    h('p.daily-day', {}, dayName(day)),
    h('p', {}, `${spec.width * spec.height} tiles. ${KIND[MOOD[spec.theme]]}`),
    h('p', {}, dailyLog.begun(day)
      ? 'You have already begun. You go on from where you stopped, and what you saw is not shown again.'
      : 'Everyone gets this garden today, and one attempt.'),
    h('div.daily-actions', {}, go, h('button', { type: 'button', onclick: click(app, () => app.title()) }, 'Back')),
  );
  app.ui.append(root);
  go.focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.title());
  return () => {
    stop();
    root.remove();
  };
}

export function showDailyResult(app: App, day: string, r: GardenResult): CloseScreen {
  const stars = [
    [r.stars.door, r.stars.door ? 'Reached the door' : 'Did not reach the door'],
    [r.stars.noBump, r.bumps ? `Bumped ${r.bumps === 1 ? 'once' : `${r.bumps} times`}` : 'Never bumped'],
    [r.stars.noLantern, r.lightsUsed ? `Used ${r.lightsUsed} ${r.lightsUsed === 1 ? 'light' : 'lights'}` : 'No light used'],
  ] as const;
  const share = h('button.primary', { type: 'button', onclick: click(app, () => (closeShare = showShare(app, day, r))) }, 'Share picture');
  const next = h('p.daily-next');
  const root = h('section.daily.daily-result', { 'aria-label': 'Daily maze finished' },
    h('p.daily-day', {}, dayName(day)),
    h('h2', {}, !r.stars.door ? 'The moth found you' : r.count === 3 ? 'Perfect walk' : 'You found the door'),
    h('ul.daily-stars', {}, ...stars.map(([on, label]) => h('li', { class: on ? 'won' : '' }, h('span', { html: starIcon(on) }), label))),
    h('div.daily-actions', {}, share, h('button', { type: 'button', onclick: click(app, () => app.title()) }, 'Back')),
    next,
  );
  let closeShare: (() => void) | undefined;
  const tick = () => {
    const m = minutesToNext(new Date());
    next.textContent = `Next maze in ${m >= 60 ? `${Math.floor(m / 60)} h ` : ''}${m % 60} min`;
  };
  tick();
  const clock = setInterval(tick, 20000);
  app.ui.append(root);
  share.focus({ preventScroll: true });
  const stop = menuKeys(root, () => app.title());
  return () => {
    stop();
    clearInterval(clock);
    closeShare?.();
    root.remove();
  };
}

const click = (app: App, fn: () => void) => () => {
  app.sfx.unlock();
  app.sfx.click();
  fn();
};
