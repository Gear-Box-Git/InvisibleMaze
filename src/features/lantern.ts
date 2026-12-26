import * as THREE from 'three';
import { LANTERN_RADIUS, TIMING } from '../core/session';
import type { Reveal } from '../render/walls';
import type { GardenFeature } from './feature';

const FADE_IN = 0.1;
const FADE_OUT = 0.3;

/** Raise the lantern: walls near that spot show for a second. The light stays where it was raised. */
export const lantern: GardenFeature = {
  id: 'lantern',
  applies: (spec) => spec.lights > 0,
  start({ session, view, hud }) {
    let reveal: Reveal | null = null;
    let age = 0;
    const light = new THREE.PointLight('#ffd98a', 0, 5, 1.4);
    light.position.y = 1.1;
    view.root.add(light);
    hud.setLights(session.lightsLeft, session.spec.lights);

    const stop = () => {
      reveal?.remove();
      reveal = null;
      light.intensity = 0;
    };
    const offs = [
      session.events.on('lantern', ({ x, y, left }) => {
        stop();
        age = 0;
        reveal = view.walls.addReveal(x, -y, LANTERN_RADIUS, 0);
        light.position.set(x, 1.1, -y);
        hud.setLights(left, session.spec.lights);
      }),
      session.events.on('lanternEmpty', () => hud.shakeLights()),
      session.events.on('restart', () => {
        stop();
        hud.setLights(session.lightsLeft, session.spec.lights);
      }),
    ];
    return {
      update(dt) {
        if (!reveal) return;
        age += dt;
        // The full second is spent at full strength; the fades are extra.
        const k = Math.min(1, age / FADE_IN) * (1 - THREE.MathUtils.smoothstep(age, TIMING.lantern, TIMING.lantern + FADE_OUT));
        reveal.strength = k;
        light.intensity = k * 3.2;
        if (age > TIMING.lantern + FADE_OUT) stop();
      },
      dispose() {
        stop();
        offs.forEach((off) => off());
      },
    };
  },
};
