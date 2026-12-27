import { BellArches } from '../render/tiles';
import type { Reveal } from '../render/walls';
import { h } from '../ui/dom';
import { bellIcon } from '../ui/icons';
import type { GardenFeature } from './feature';

const RADIUS = 1.8;
/** Seconds the walls answer a bell. */
const ANSWER = 1.6;

/** The door sleeps until every bell has rung. Each bell also makes the walls around it answer. Rules: core/ground.ts. */
export const bells: GardenFeature = {
  id: 'bells',
  applies: (spec) => !!spec.bells,
  start({ session, view, hud, sfx }) {
    const { ground } = session;
    const arches = new BellArches(ground.bells, view.theme);
    view.root.add(arches.root);
    view.door.setAwake(false, true);
    const count = h('div.bells', { role: 'img' });
    hud.slot.append(count);
    const show = () => {
      const left = ground.bellsLeft;
      const all = ground.bells.length;
      count.innerHTML = ground.bells.map((_, i) => bellIcon(i < all - left)).join('');
      count.setAttribute('aria-label', `${all - left} of ${all} bells rung`);
    };
    show();
    let reveal: Reveal | null = null;
    let age = 0;
    const hide = () => {
      reveal?.remove();
      reveal = null;
    };
    const offs = [
      session.events.on('bell', ({ cell, left }) => {
        arches.ring(cell);
        hide();
        age = 0;
        reveal = view.walls.addReveal(cell.x + 0.5, -(cell.y + 0.5), RADIUS, 0);
        show();
        const f = [587, 659, 784, 880][ground.bells.length - left - 1] ?? 880;
        [1, 2.01, 2.99, 4.2].forEach((k, i) => sfx.tone(f * k, 2.2 / (i + 1), 0.1 / (i + 1), 'sine'));
        if (left) hud.say(left === 1 ? 'One more bell.' : `${left} more bells.`, 1.8);
        else {
          view.door.setAwake(true);
          hud.say('The door is awake.', 2.4);
          [587, 740, 880, 1175].forEach((n, i) => sfx.tone(n, 1.2, 0.05, 'triangle', 0.35 + i * 0.12));
        }
      }),
      session.events.on('doorAsleep', ({ left }) => {
        hud.say(`The door is asleep. ${left === 1 ? 'One bell has' : `${left} bells have`} not rung yet.`, 2.6);
        sfx.empty();
      }),
      session.events.on('restart', () => {
        hide();
        arches.reset();
        view.door.setAwake(false);
        show();
      }),
    ];
    return {
      update(dt) {
        arches.update(dt);
        if (!reveal) return;
        age += dt;
        reveal.strength = Math.min(1, age * 8) * Math.min(1, Math.max(0, (ANSWER - age) * 2.5));
        if (age > ANSWER) hide();
      },
      dispose() {
        hide();
        count.remove();
        offs.forEach((off) => off());
      },
    };
  },
};
