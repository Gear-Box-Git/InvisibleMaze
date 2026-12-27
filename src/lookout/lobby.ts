import { android, hasAddress } from '../app/android';
import type { App } from '../app/app';
import { CODE_LENGTH, makeCode, readCode, type Side } from '../core/rules/lookout';
import { h } from '../ui/dom';
import { Link, type Trouble } from './link';
import { forgetAddress, LookoutPlay } from './play';
import { button, panel } from './screens';

const TROUBLE: Record<Trouble, string> = {
  offline: android
    ? 'Can’t get online right now. Still trying.'
    : 'Can’t get online right now, so only windows on this computer can join. Still trying.',
  'not-found': 'Nobody is waiting with that code yet. Still looking.',
  full: 'Two people are already playing with that code. Still trying.',
  version: `Your friend has a different version of the game. ${hasAddress() ? 'Reload both screens.' : 'You both need the newest one.'}`,
};

/** Choose a place on the tower or in the garden, or use a friend's code. */
export function lobby(app: App): void {
  const field = h('input.code-field', {
    type: 'text', 'aria-label': 'Your friend’s code', placeholder: 'Code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: CODE_LENGTH + 2,
  });
  const problem = h('p.problem', { role: 'alert' });
  const join = (e: Event) => {
    e.preventDefault();
    app.sfx.unlock();
    app.sfx.click();
    const code = readCode(field.value);
    if (code) joining(app, code);
    else {
      problem.textContent = `A code is ${CODE_LENGTH} letters, like KTRPX.`;
      field.focus();
    }
  };
  app.show(panel(app, () => app.title(),
    h('h2', {}, 'One looks, one walks'),
    h('p', {}, 'The lookout sees walls only where the lamp shines. The walker sees an empty floor. You have to talk.'),
    h('h3', {}, 'On two screens'),
    h('div.actions', {},
      button(app, 'I’ll look', () => hosting(app, 'guest'), true),
      button(app, 'I’ll walk', () => hosting(app, 'host'))),
    h('form.join', { onsubmit: join }, field, h('button', { type: 'submit' }, 'Join')),
    problem,
    h('h3', {}, 'On this screen'),
    h('div.actions', {}, button(app, 'Share one screen', () => sharing(app)), button(app, 'Back', () => app.title())),
  ));
}

function hosting(app: App, walker: Side): void {
  const code = makeCode(() => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32);
  const link = new Link('host', code);
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('lookout', code);
  const status = h('p.status', { role: 'status' }, 'Waiting for your friend.');
  // Without an address a friend could open, the code is all there is to pass on.
  const linked = hasAddress();
  const here = linked && /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const share = linked
    ? button(app, 'share' in navigator ? 'Send the link' : 'Copy the link', () => void sendLink(url.href, share), true)
    : button(app, 'Copy the code', () => void copyCode(code, share), true);
  let play: LookoutPlay | null = null;
  link.events.on('trouble', ({ what }) => (status.textContent = what ? TROUBLE[what] : 'Waiting for your friend.'));
  link.events.on('joined', () => {
    if (play) return;
    play = new LookoutPlay(app, link);
    play.start(walker);
  });
  const close = panel(app, () => lobby(app),
    h('h2', {}, walker === 'guest' ? 'You are the lookout' : 'You are the walker'),
    h('p', {}, `Your friend chooses “Play with a friend” and types this code${linked ? ', or opens your link' : ''}.`),
    h('div.code', { 'aria-label': `Code ${[...code].join(' ')}` }, code),
    status,
    here && h('p.small', {}, 'The link only opens on this computer. On another device, open the game there and type the code.'),
    h('div.actions', {}, share, button(app, 'Cancel', () => lobby(app))),
  );
  app.show(() => {
    close();
    if (!play) link.close();
  });
}

/** Look for the friend whose code this is until they answer. */
export function joining(app: App, code: string): void {
  const link = new Link('guest', code);
  const status = h('p.status', { role: 'status' }, 'Looking for your friend.');
  let play: LookoutPlay | null = null;
  link.events.on('trouble', ({ what }) => (status.textContent = what ? TROUBLE[what] : 'Found them.'));
  // The garden itself opens when the host says which one.
  link.events.on('joined', () => (play ??= new LookoutPlay(app, link)));
  const cancel = () => {
    forgetAddress();
    play = null;
    lobby(app);
  };
  const close = panel(app, cancel,
    h('h2', {}, 'Joining'),
    h('div.code', {}, code),
    status,
    h('div.actions', {}, button(app, 'Cancel', cancel)),
  );
  app.show(() => {
    close();
    if (!play) link.close();
  });
}

function sharing(app: App): void {
  const touch = matchMedia('(pointer: coarse)').matches;
  app.show(panel(app, () => lobby(app),
    h('h2', {}, 'Two people, one screen'),
    h('ul.how', {},
      h('li', {}, h('b', {}, 'Walker: '), touch
        ? 'shut your eyes and keep a thumb on the pad in the corner. Swipe once for each tile.'
        : 'shut your eyes and keep your fingers on the arrow keys. One press is one tile.'),
      h('li', {}, h('b', {}, 'Lookout: '), `${touch ? 'drag on the garden' : 'move the mouse'} to shine the lamp, and say which way to go.`)),
    h('p', {}, 'No peeking.'),
    h('div.actions', {}, button(app, 'Start', () => new LookoutPlay(app, null).start('host'), true), button(app, 'Back', () => lobby(app))),
  ));
}

async function copyCode(code: string, label: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(code);
    label.textContent = 'Code copied';
  } catch {
    label.textContent = 'Read the code out instead';
  }
}

async function sendLink(url: string, label: HTMLElement): Promise<void> {
  try {
    if ('share' in navigator) await navigator.share({ title: 'Invisible Maze', text: 'Be my other pair of eyes.', url });
    else {
      await (navigator as Navigator).clipboard.writeText(url);
      label.textContent = 'Link copied';
    }
  } catch (e) {
    // Closing the share sheet is not a failure. Without clipboard access, show the link to copy by hand.
    if ((e as Error).name !== 'AbortError') label.replaceWith(h('input.link-field', { readonly: true, value: url, 'aria-label': 'Link for your friend' }));
  }
}
