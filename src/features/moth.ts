import * as THREE from 'three';
import { FLEE } from '../core/rules/flee';
import { Moth, MOTH, mothHome } from '../core/rules/moth';
import { LandingMark, MothModel, type MothPose } from '../render/moth';
import type { GardenFeature } from './feature';

/** Body heights: on the floor, clear of the walls and the walker, and sitting on the walker's head. */
const FLOOR = 0.3;
const AIR = 1.75;
const HEAD = 1.12;

/** Something moving smoothly towards a value, at about `rate` per second. */
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** A giant moth sleeps in the garden and flies to where a lantern was raised. Rules: core/rules/moth.ts. */
export const moth: GardenFeature = {
  id: 'moth',
  applies: (spec) => !!spec.moth,
  start({ spec, session, view, hud, sfx }) {
    const brain = new Moth(mothHome(session.maze, spec.seed), spec.mothSpeed);
    const model = new MothModel();
    const mark = new LandingMark(MOTH.radius, session.maze.width, session.maze.height);
    view.root.add(mark.root, model.root);

    const middle = { x: session.maze.width / 2, y: session.maze.height / 2 };
    const towards = (x: number, y: number) => Math.atan2(x - brain.x, -(y - brain.y));
    // Asleep it faces the middle of the garden, near side first, so that the wings show.
    const homeHeading = towards(middle.x - 0.5, middle.y - 3);
    const pose: MothPose = { x: brain.x, y: FLOOR, z: -brain.y, heading: homeHeading, spread: 0, beat: 0, rate: 0, wrap: 0, rear: 0 };
    let flightTime = 1;
    let warmth = 0;
    let warned = false;
    /** After a catch it flies home. Only for show: in the rules it is there once the garden starts again. */
    let goingHome = false;
    let patter = 0;

    const offs = [
      session.events.on('lantern', ({ x, y }) => {
        const asleep = brain.state === 'asleep' || brain.state === 'resting';
        goingHome = false;
        brain.see(x, y);
        flightTime = brain.secondsLeft;
        mark.place(x, -y);
        if (asleep) {
          sfx.tone(220, 0.5, 0.06, 'triangle', 0.15, 330);
          sfx.tone(233, 0.5, 0.04, 'sine', 0.2, 350);
        }
        if (!warned && spec.hint) hud.say('The moth saw your light. Walk away from here!', 2.6);
        warned = true;
      }),
      session.events.on('caught', () => {
        hud.say(`The moth landed on you and scared you away!${spec.oneAttempt ? '' : ' Try again.'}`, 3.2);
        patter = 0;
        sfx.hush(0.5, 500, 0.2);
        // A little shriek, then the tune of having to start again.
        sfx.tone(520, 0.3, 0.1, 'triangle', FLEE.touch, 1250);
        [330, 262, 196].forEach((f, i) => sfx.tone(f, 0.7, 0.07, 'triangle', FLEE.touch + 0.5 + i * 0.13));
      }),
      session.events.on('restart', () => {
        brain.reset();
        goingHome = Math.hypot(pose.x - brain.x, pose.z + brain.y) > 0.1;
      }),
    ];

    const update = (dt: number) => {
      const at = session.position;
      // Once the door is reached nobody is left to land on.
      if (brain.update(dt, session.phase === 'walk' ? at : { x: -99, y: -99 })) session.fail('moth');

      const walkerNear = session.phase === 'walk' && Math.hypot(at.x - brain.x, at.y - brain.y) < 1.05;
      const caught = brain.state === 'caught';
      // Lands on the head, rears up behind it with its wings wide, chases for a moment, then goes home.
      const scare = FLEE.touch + FLEE.jump;
      const chase = scare + 0.7;
      const t = session.phaseTime;
      if (caught && t > chase && !goingHome) goingHome = Math.hypot(pose.x - brain.home.x, pose.z + brain.home.y) > 0.1;
      if (caught && t > scare && t < session.caughtTime - FLEE.rest) {
        patter -= dt;
        if (patter <= 0) {
          patter = 0.13;
          sfx.step();
        }
      }
      let to = { y: FLOOR, spread: 0, beat: 0, rate: 0.6, wrap: 0, quick: 5 };
      switch (brain.state) {
        case 'asleep':
          // It lets you walk under it: lifts up in its sleep and comes down again behind you.
          if (walkerNear) to = { y: AIR, spread: 0.85, beat: 0.35, rate: 2, wrap: 0, quick: 7 };
          break;
        case 'waking':
          to = { y: AIR * 0.7, spread: 1, beat: 0.8, rate: 4, wrap: 0, quick: 4 };
          break;
        case 'flying':
          to = { y: AIR, spread: 1, beat: 0.7, rate: 2.6, wrap: 0, quick: 5 };
          break;
        case 'landing':
          to = { y: HEAD, spread: 1, beat: 1, rate: 4, wrap: 0, quick: 5 };
          break;
        case 'resting':
          to = { y: walkerNear ? AIR : FLOOR + 0.12, spread: 0.7, beat: 0.12, rate: 1.4, wrap: 0, quick: 5 };
          break;
        case 'caught':
          if (t < FLEE.touch) to = { y: HEAD - 0.06, spread: 1, beat: 0.2, rate: 3, wrap: 0.5, quick: 14 };
          else if (t < scare) to = { y: 1.45, spread: 1, beat: 0.3, rate: 5, wrap: 0, quick: 12 };
          else if (t < chase) to = { y: 1.45, spread: 1, beat: 0.9, rate: 4.5, wrap: 0, quick: 6 };
          break;
      }

      if (goingHome) {
        const dx = brain.home.x - pose.x;
        const dz = -brain.home.y - pose.z;
        const d = Math.hypot(dx, dz);
        const k = Math.min(1, (dt * 7) / Math.max(d, 1e-6));
        pose.x += dx * k;
        pose.z += dz * k;
        goingHome = d > 0.05;
        if (d > 0.7) to = { y: AIR, spread: 1, beat: 0.8, rate: 3.5, wrap: 0, quick: 6 };
      } else if (caught) {
        const runner = view.walker.root.position;
        if (t < scare) {
          pose.x = ease(pose.x, at.x, 14, dt);
          pose.z = ease(pose.z, -at.y - (t < FLEE.touch ? 0 : 0.6), 14, dt);
        } else if (t < chase) {
          pose.x = ease(pose.x, runner.x, 2.5, dt);
          pose.z = ease(pose.z, runner.z, 2.5, dt);
        }
      } else {
        pose.x = ease(pose.x, brain.x, 16, dt);
        pose.z = ease(pose.z, -brain.y, 16, dt);
      }

      let heading = pose.heading;
      if (goingHome) heading = Math.atan2(brain.home.x - pose.x, -brain.home.y - pose.z);
      else if (caught && t < scare) heading = -0.36; // towards the camera
      else if (caught && t < chase) heading = Math.atan2(view.walker.root.position.x - pose.x, view.walker.root.position.z - pose.z);
      else if (caught) heading = homeHeading;
      else if (brain.target && Math.hypot(brain.target.x - brain.x, brain.target.y - brain.y) > 0.3) heading = towards(brain.target.x, brain.target.y);
      else if (brain.state === 'asleep' && brain.x === brain.home.x && brain.y === brain.home.y) heading = homeHeading;
      const turn = Math.atan2(Math.sin(heading - pose.heading), Math.cos(heading - pose.heading));
      pose.heading += turn * (1 - Math.exp(-(caught ? 14 : 6) * dt));

      pose.y = ease(pose.y, to.y, to.quick, dt);
      pose.spread = ease(pose.spread, to.spread, to.quick, dt);
      pose.beat = ease(pose.beat, to.beat, 7, dt);
      pose.wrap = ease(pose.wrap, to.wrap, 6, dt);
      pose.rear = ease(pose.rear, caught && t > FLEE.touch && t < scare ? 1 : 0, 10, dt);
      pose.rate = to.rate;
      model.update(dt, pose);
      if (model.beats && pose.beat > 0.3) sfx.hush(0.16, 260, 0.1 + 0.12 * Number(brain.state === 'landing'));

      warmth = ease(warmth, brain.hunting ? 1 : 0, brain.hunting ? 8 : 5, dt);
      mark.update(warmth, brain.hunting ? THREE.MathUtils.clamp(1 - brain.secondsLeft / flightTime, 0, 1) : 1);
    };
    update(0);

    return {
      update,
      dispose() {
        offs.forEach((off) => off());
        mark.dispose();
        model.dispose();
      },
    };
  },
};
