import type { Sfx } from '../audio/sfx';
import { DEFAULT_RAIN, Showers } from '../core/rules/rain';
import { RainView } from '../render/rain';
import type { GardenFeature } from './feature';

/** Prints are gone after about this many seconds of full rain. */
const WASH_SECONDS = 1.6;

/** Showers pass over: splashes trace the walls, prints wash away, and the walker waits until it stops. */
export const rain: GardenFeature = {
  id: 'rain',
  applies: (spec) => !!spec.rain,
  start({ spec, session, view, hud, sfx }) {
    const { width, height } = session.maze;
    const showers = new Showers({ ...DEFAULT_RAIN, ...spec.shower }, width, height, spec.seed);
    const picture = new RainView(view.walls.runs, width, height);
    const patter = new Patter(sfx);
    view.root.add(picture.root);
    session.held = true;

    const offs = [
      session.events.on('held', () => {
        if (showers.count > 1) hud.say('Wait here until the shower has passed.', 1.2);
      }),
      session.events.on('won', () => {
        picture.stop();
        session.held = false;
      }),
      session.events.on('restart', () => {
        showers.reset();
        picture.reset();
        session.held = true;
      }),
    ];
    return {
      update(dt) {
        showers.update(dt, !session.motionKind);
        // Once the door is reached no shower may wash away the last prints.
        if (session.phase !== 'won') {
          session.held = showers.holding;
          if (session.held && showers.count === 1 && session.phase === 'walk')
            hud.say(spec.hint ?? 'Watch where the drops splash.', 0.25);
          if (showers.falling) {
            view.footprints.wash(dt / WASH_SECONDS, (x, z) => showers.level(x, -z));
            patter.update(dt, middle(showers, width, height));
          }
        }
        const p = session.position;
        picture.update(showers, p.x, -p.y, view.stage.renderer);
      },
      dispose() {
        offs.forEach((off) => off());
        session.held = false;
        picture.dispose();
      },
    };
  },
};

/** How much of the garden is being rained on, 0..1. */
function middle(s: Showers, w: number, h: number): number {
  let sum = 0;
  for (const [x, y] of [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]] as const) sum += s.level(x * w, y * h);
  return sum / 5;
}

/** Rain made of many short breaths of noise, with now and then a drop that rings on glass. */
class Patter {
  private breath = 0;
  private drop = 0;

  constructor(private sfx: Sfx) {}

  update(dt: number, level: number): void {
    this.breath -= dt;
    this.drop -= dt * level;
    if (this.breath <= 0 && level > 0.02) {
      this.breath = 0.09;
      this.sfx.hush(0.5, 2200 + Math.random() * 3200, 0.022 * level);
      this.sfx.hush(0.35, 700 + Math.random() * 500, 0.014 * level);
    }
    if (this.drop <= 0) {
      this.drop = 0.04 + Math.random() * 0.12;
      this.sfx.tone(1700 + Math.random() * 2200, 0.09, 0.008 + Math.random() * 0.01, 'sine');
    }
  }
}
