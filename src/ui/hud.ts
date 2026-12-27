import type { GardenSession } from '../core/session';
import { h } from './dom';
import { lanternIcon, menuIcon, restartIcon } from './icons';

export interface HudActions {
  onLantern(): void;
  /** Left out when there is only one attempt. */
  onRestart?(): void;
  onMenu(): void;
}

/** What sits over the garden while playing: lights, countdown, a hint and two buttons. */
export class Hud {
  readonly root: HTMLElement;
  /** Free space under the lights, for features to add their own small readouts. */
  readonly slot: HTMLElement;
  private lights: HTMLButtonElement;
  private bigLantern: HTMLButtonElement;
  private count: HTMLElement;
  private title: HTMLElement;
  private hint: HTMLElement;
  private shown = '';
  private message: { text: string; until: number } | null = null;

  constructor(parent: HTMLElement, private session: GardenSession, actions: HudActions) {
    // Buttons give up focus at once, so Space keeps meaning "lantern".
    const press = (fn: () => void) => (e: Event) => {
      (e.currentTarget as HTMLElement).blur();
      fn();
    };
    const spec = session.spec;
    this.lights = h('button.lights', { type: 'button', onclick: press(actions.onLantern) });
    this.bigLantern = h('button.big-lantern', { type: 'button', 'aria-label': 'Raise the lantern', html: lanternIcon(true), onclick: press(actions.onLantern) });
    this.lights.hidden = this.bigLantern.hidden = !spec.lights;
    this.slot = h('div.hud-slot');
    this.count = h('div.count', { role: 'timer', 'aria-label': 'Seconds left to look' });
    this.title = h('div.garden-name', {}, spec.name);
    this.hint = h('p.hint', { role: 'status' });
    this.root = h('div.hud', {},
      h('div.hud-left', {}, this.lights, this.slot),
      this.count,
      this.title,
      this.hint,
      h('div.hud-buttons', {},
        actions.onRestart && h('button.round', { type: 'button', 'aria-label': 'Start this garden again', title: 'Start again (R)', html: restartIcon, onclick: press(actions.onRestart) }),
        h('button.round', { type: 'button', 'aria-label': 'Menu', title: 'Menu (Esc)', html: menuIcon, onclick: press(actions.onMenu) }),
      ),
      this.bigLantern,
    );
    parent.append(this.root);
    this.update();
  }

  set visible(v: boolean) {
    this.root.hidden = !v;
  }

  setLights(left: number, of: number): void {
    this.lights.innerHTML = Array.from({ length: of }, (_, i) => lanternIcon(i < left)).join('');
    this.lights.setAttribute('aria-label', `Raise the lantern. ${left} of ${of} lights left`);
    this.lights.title = 'Raise the lantern (Space)';
    this.bigLantern.innerHTML = lanternIcon(left > 0);
  }

  shakeLights(): void {
    for (const el of [this.lights, this.bigLantern])
      el.animate?.([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 });
  }

  /** Show a line at the bottom for a while. Features may use this. */
  say(text: string, seconds = 3): void {
    this.message = { text, until: performance.now() + seconds * 1000 };
  }

  update(): void {
    const s = this.session;
    const looking = s.phase === 'look';
    this.count.classList.toggle('on', looking);
    const n = String(Math.max(1, Math.ceil(s.lookLeft)));
    if (looking && this.count.textContent !== n) {
      this.count.textContent = n;
      this.count.animate?.([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    }
    this.title.classList.toggle('on', s.phase === 'ready');
    if (this.message && performance.now() > this.message.until) this.message = null;
    const idle = s.phase === 'walk' && s.steps + s.bumps === 0 && s.phaseTime > 0.5;
    const text =
      this.message?.text ??
      (s.phase === 'ready' || looking ? (s.spec.hint ?? '') : idle ? ((s.spec.flash < 1 && s.spec.hint) || (s.ground.bells.length ? 'Now ring every bell, then walk to the door.' : 'Now walk to the glowing door.')) : '');
    if (text !== this.shown) {
      this.shown = text;
      if (text) this.hint.textContent = text;
      this.hint.classList.toggle('on', !!text);
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
