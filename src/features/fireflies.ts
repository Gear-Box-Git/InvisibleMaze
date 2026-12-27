import * as THREE from 'three';
import { Fireflies, FIREFLY } from '../core/rules/fireflies';
import { haloTexture } from '../render/door';
import type { Reveal } from '../render/walls';
import type { GardenFeature } from './feature';

const HEIGHT = 1.05;

/** Fireflies light the walls they pass, and come along when touched. Rules: core/rules/fireflies.ts. */
export const fireflies: GardenFeature = {
  id: 'fireflies',
  applies: (spec) => !!spec.fireflies,
  start({ spec, session, view, sfx }) {
    const swarm = new Fireflies(spec.fireflies!, session.maze.width, session.maze.height, spec.seed);
    const root = new THREE.Group();
    view.root.add(root);
    const bodies = swarm.all.map(() => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshBasicMaterial({ color: '#fbffc4' }));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#d8ff7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
      const light = new THREE.PointLight('#d9ff8a', 1.6, 3.4, 1.5);
      g.add(body, halo, light);
      root.add(g);
      return { g, halo, light };
    });
    let lights: Reveal[] = [];
    const light = () => {
      lights.forEach((r) => r.remove());
      lights = swarm.all.map((f) => view.walls.addReveal(f.x, -f.y, FIREFLY.radius, 0));
    };
    light();
    let time = 0;
    // A new start clears every light on the walls.
    const off = session.events.on('restart', () => {
      swarm.reset();
      light();
    });
    return {
      update(dt) {
        time += dt;
        for (const _ of swarm.update(dt, session.phase === 'walk' ? session.position : null))
          [1175, 1480, 1760].forEach((n, i) => sfx.tone(n, 0.4, 0.04, 'sine', i * 0.07));
        const playing = session.phase === 'walk' || session.phase === 'look';
        swarm.all.forEach((f, i) => {
          const b = bodies[i]!;
          const flicker = 0.9 + 0.1 * Math.sin(time * 5 + i * 2);
          b.g.position.set(f.x, HEIGHT + Math.sin(time * 1.9 + i) * 0.09 + (f.state === 'following' ? 0.35 : 0), -f.y);
          b.halo.scale.setScalar(0.75 * flicker);
          b.light.intensity = 1.6 * flicker;
          const r = lights[i]!;
          r.x = f.x;
          r.z = -f.y;
          r.strength += ((playing ? 0.92 * flicker : 0) - r.strength) * Math.min(1, dt * 4);
        });
      },
      dispose() {
        lights.forEach((r) => r.remove());
        off();
      },
    };
  },
};
