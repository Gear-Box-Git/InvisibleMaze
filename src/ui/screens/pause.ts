import type { App, CloseScreen } from '../../app/app';
import { h } from '../dom';
import { menuKeys } from '../keys';

export interface PauseActions {
  resume(): void;
  restart?(): void;
  settings(): void;
  map?(): void;
  /** What is special about this place. */
  about?: string;
  leave(): void;
}

export const controlsText = (): string =>
  matchMedia('(pointer: coarse)').matches
    ? 'Swipe to walk, or tap a tile next to you. The round button raises the lantern.'
    : 'Arrow keys or WASD walk. Space raises the lantern. R starts again.';

export function showPause(app: App, go: PauseActions): CloseScreen {
  const button = (label: string, fn: () => void, primary = false) =>
    h(primary ? 'button.primary' : 'button', { type: 'button', onclick: () => { app.sfx.click(); fn(); } }, label);
  const resume = button('Carry on', go.resume, true);
  const root = h('div.veil', {},
    h('section.panel', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title' },
      h('h2', { id: 'pause-title' }, 'Paused'),
      go.about && h('p', {}, go.about),
      h('div.stack', {},
        resume,
        go.restart && button('Start again', go.restart),
        go.map && button('Garden map', go.map),
        button('Settings', go.settings),
        button('Leave garden', go.leave),
      ),
      h('p.small', {}, go.restart ? controlsText() : controlsText().replace(' R starts again.', '')),
    ),
  );
  app.ui.append(root);
  resume.focus({ preventScroll: true });
  const stop = menuKeys(root, go.resume);
  return () => {
    stop();
    root.remove();
  };
}
