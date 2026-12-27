import { android, base64, hasAddress } from '../app/android';
import type { App } from '../app/app';
import { dayName, shareText } from '../core/rules/daily';
import type { GardenResult } from '../core/session';
import { h } from '../ui/dom';
import { sharePicture } from './picture';

/** Where friends can play, unless the game only runs on this machine. */
function publicLink(): string | undefined {
  const { hostname, origin, pathname } = location;
  if (!hasAddress() || /^(localhost|127\.|\[::1\])/.test(hostname)) return undefined;
  return `${origin}${pathname}?mode=daily`;
}

/** Shows the picture first, then offers what this browser can do with it. */
export function showShare(app: App, day: string, r: GardenResult): () => void {
  const words = shareText(day, r, publicLink());
  const status = h('p.daily-status', { role: 'status' }, 'Making the picture…');
  const frame = h('div.daily-frame');
  const actions = h('div.daily-actions');
  const dialog = h('dialog.daily-share', { 'aria-label': 'Share your walk' },
    frame,
    h('p', {}, 'This shows the walls. Friends who still want to play today are better off with the words.'),
    actions,
    status,
  );
  let url = '';
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    dialog.close();
    dialog.remove();
    URL.revokeObjectURL(url);
  };
  const button = (label: string, fn: () => void | Promise<void>, primary = false) =>
    h(primary ? 'button.primary' : 'button', { type: 'button', onclick: () => { app.sfx.click(); void fn(); } }, label);

  const copyWords = button('Copy words', async () => {
    try {
      await navigator.clipboard.writeText(words);
      status.textContent = 'Copied. Paste it anywhere.';
    } catch {
      // No clipboard here: put the words where they can be selected.
      status.textContent = words;
    }
  });
  actions.append(copyWords, button('Close', close));
  // The garden behind listens for Escape and the walking keys too.
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  app.ui.append(dialog);
  dialog.showModal();

  sharePicture(app.game!).then(
    (blob) => {
      if (!open) return;
      url = URL.createObjectURL(blob);
      const file = new File([blob], `invisible-maze-${day}.png`, { type: 'image/png' });
      frame.append(h('img', { src: url, alt: `Footprints over the walls of the garden of ${dayName(day)}` }));
      status.textContent = '';
      const save = async () => {
        if (android) {
          const saved = android.savePicture(file.name, await base64(blob));
          status.textContent = saved ? 'Saved with your downloads.' : 'The picture could not be saved. Share it instead.';
          return;
        }
        h('a', { href: url, download: file.name }).click();
        status.textContent = 'Saved with your downloads.';
      };
      // The Windows program can't be relied on to have a share sheet that works.
      const canShare = !!android || (hasAddress() && !!navigator.canShare?.({ files: [file] }));
      const saveButton = button('Save picture', save, !canShare);
      if (!android || android.canSave()) actions.prepend(saveButton);
      if (!canShare) return saveButton.focus();
      const send = button('Share', async () => {
        if (android) {
          if (!android.sharePicture(file.name, await base64(blob), words)) status.textContent = 'Sharing did not work here.';
          return;
        }
        try {
          await navigator.share({ files: [file], text: words });
        } catch (e) {
          if ((e as Error).name !== 'AbortError') status.textContent = 'Sharing did not work here. Save the picture instead.';
        }
      }, true);
      actions.prepend(send);
      send.focus();
    },
    () => (status.textContent = 'The picture could not be made in this browser.'),
  );
  return close;
}
