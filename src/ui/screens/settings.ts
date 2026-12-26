import type { App, CloseScreen } from '../../app/app';
import type { SettingValues } from '../../app/settings';
import { h } from '../dom';
import { menuKeys } from '../keys';

export function showSettings(app: App, back: () => void, canErase: boolean): CloseScreen {
  const click = (fn: () => void) => () => {
    app.sfx.click();
    fn();
  };
  const slider = (key: keyof SettingValues, label: string) => {
    const out = h('b', { 'aria-hidden': 'true' });
    const input = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(app.settings.values[key] * 100) });
    const paint = () => {
      out.textContent = input.value === '0' ? 'Off' : `${input.value}%`;
      input.style.setProperty('--fill', `${input.value}%`);
    };
    input.addEventListener('input', () => {
      app.settings.set(key, Number(input.value) / 100);
      paint();
    });
    // Let go: hear how loud it is now.
    if (key === 'sounds') input.addEventListener('change', () => app.sfx.bump());
    paint();
    return h('label.slider', {}, h('span', {}, label), out, input);
  };

  const full = document.fullscreenEnabled && h('button', { type: 'button', onclick: click(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }) });
  const paintFull = () => {
    if (full) full.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
  };
  paintFull();
  document.addEventListener('fullscreenchange', paintFull);

  const danger = h('div.stack');
  const ask = () => {
    const keep = h('button', { type: 'button', onclick: click(() => offer(true)) }, 'Keep them');
    danger.replaceChildren(
      h('p', { role: 'alert' }, 'Erase every star and close all gardens but the first? This cannot be undone.'),
      h('div.actions', {}, keep, h('button.erase', { type: 'button', onclick: click(() => {
        app.progress.erase();
        danger.replaceChildren(h('p', { role: 'status' }, 'All stars erased.'));
        done.focus();
      }) }, 'Erase')),
    );
    keep.focus();
  };
  const offer = (focus = false) => {
    const b = h('button.quiet', { type: 'button', onclick: click(ask) }, 'Erase my stars');
    danger.replaceChildren(b);
    if (focus) b.focus();
  };
  // Not from the pause panel: the garden being played would no longer be open.
  if (canErase) offer();

  const done = h('button.primary', { type: 'button', onclick: click(back) }, 'Done');
  const root = h('div.veil', {},
    h('section.panel', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'settings-title' },
      h('h2', { id: 'settings-title' }, 'Settings'),
      slider('music', 'Music'),
      slider('sounds', 'Sounds'),
      full,
      danger,
      done,
    ),
  );
  app.ui.append(root);
  done.focus({ preventScroll: true });
  const stop = menuKeys(root, back);
  return () => {
    stop();
    document.removeEventListener('fullscreenchange', paintFull);
    root.remove();
  };
}
