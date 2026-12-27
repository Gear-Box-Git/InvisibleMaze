import * as THREE from 'three';
import { DELTA } from '../core/grid';
import { wayBack } from '../core/rules/flee';
import { type GardenSession, TIMING } from '../core/session';
import { Door } from './door';
import { Flee } from './flee';
import { Footprints } from './footprints';
import { disposeTree } from './geometry';
import type { Stage } from './stage';
import { type Theme, THEMES } from './themes';
import { Walker } from './walker';
import { Walls } from './walls';
import { buildWorld } from './world';

/** Draws one session: the garden, its walls, the walker and the prints. Reads the session, never changes it. */
export class GardenView {
  readonly root = new THREE.Group();
  readonly theme: Theme;
  readonly walls: Walls;
  readonly walker: Walker;
  readonly footprints: Footprints;
  readonly door: Door;
  /** Seconds since the door was reached. */
  private leaving = 0;
  private flee: Flee | null = null;
  private offs: (() => void)[] = [];

  constructor(readonly stage: Stage, readonly session: GardenSession) {
    const { maze, spec, events } = session;
    this.theme = THEMES[spec.theme];
    this.walls = new Walls(maze.runs(), maze.width, maze.height, this.theme);
    this.walker = new Walker(undefined, this.theme.coatGlow);
    this.walker.lanternVisible = spec.lights > 0;
    this.walker.snap(session.facing);
    this.footprints = new Footprints(this.theme.print);
    this.door = new Door(maze.width, maze.height, this.theme);
    this.root.add(
      buildWorld(maze.width, maze.height, this.theme, new Set([...session.ground.ice, ...session.ground.pads])),
      this.door.root,
      this.footprints.mesh,
      this.walls.root,
      this.walker.root,
    );
    stage.scene.background = new THREE.Color(this.theme.seaFar);
    stage.scene.add(this.root);
    stage.frameGarden(maze.width, maze.height);
    stage.playIntro();

    this.offs.push(
      events.on('phase', ({ phase }) => {
        if (phase === 'look') this.walls.flashUp();
        else if (phase === 'walk') this.walls.hide();
        else if (phase === 'won') {
          // The truth comes out: footprints over the real walls.
          this.walls.flashUp();
          this.door.setOpen(true);
        }
      }),
      events.on('bump', ({ dir, run }) => {
        const p = session.position;
        const d = DELTA[dir];
        this.walls.ping(run, p.x + d.x * 0.5, 0.5, -(p.y + d.y * 0.5));
        stage.nudge(d.x, -d.y);
      }),
      events.on('slidInto', ({ dir, run }) => {
        const d = DELTA[dir];
        this.walls.ping(run, session.cell.x + 0.5 + d.x * 0.5, 0.5, -(session.cell.y + 0.5 + d.y * 0.5));
      }),
      events.on('caught', ({ by }) => {
        this.dropFlee();
        if (by === 'water') return;
        this.flee = new Flee(wayBack(session.trail), this.walker.root.position.clone());
        this.root.add(this.flee.mark);
      }),
      events.on('restart', () => {
        if (!this.flee?.comeBack()) this.dropFlee();
        stage.closeUp(null);
        this.walls.clear();
        this.footprints.clear();
        this.walker.snap(session.facing);
        this.walker.root.visible = true;
        this.walker.root.scale.setScalar(1);
        this.door.setOpen(false);
        this.leaving = 0;
      }),
    );
  }

  private dropFlee(): void {
    if (!this.flee) return;
    this.flee.mark.removeFromParent();
    disposeTree(this.flee.mark);
    this.flee = null;
  }

  update(dt: number): void {
    const s = this.session;
    if (this.flee?.done) this.dropFlee();
    if (this.flee) {
      const pose = this.flee.update(dt);
      this.stage.closeUp(this.flee.closeness ? new THREE.Vector3(pose.x, 0.75, pose.z) : null);
      this.walker.update(dt, pose);
      this.walls.update(dt);
      this.door.update(dt);
      return;
    }
    const p = s.position;
    let y = 0;
    let z = -p.y;
    let stride = s.motionKind === 'step' ? s.motionProgress : 0;
    let facing = s.facing;
    if (s.phase === 'won') {
      this.leaving += dt;
      const t = Math.min(1, this.leaving / 0.75);
      facing = 'up';
      z -= t * 0.72;
      y = THREE.MathUtils.smoothstep(t, 0.15, 0.55) * 0.25;
      stride = t < 1 ? (t * 3) % 1 : 0;
      this.walker.root.scale.setScalar(1 - THREE.MathUtils.smoothstep(t, 0.6, 1) * 0.35);
      this.walker.root.visible = t < 1;
    } else if (s.phase === 'caught') {
      // Cut off: looks about, then goes under.
      facing = (['down', 'left', 'right', 'down'] as const)[Math.min(3, Math.floor(s.phaseTime / 0.3))]!;
      const t = THREE.MathUtils.smoothstep(s.phaseTime, 1.1, TIMING.water - 0.2);
      y = -t * 0.35;
      this.walker.root.scale.setScalar(Math.max(0.01, 1 - t));
    } else {
      const { motionKind, motionProgress } = s;
      if (motionKind === 'slide' || motionKind === 'warp') this.footprints.lift();
      else this.footprints.follow(p.x, z, facing);
      // Down into one pool and up out of the other.
      const under = motionKind === 'warp' ? Math.sin(motionProgress * Math.PI) : 0;
      this.walker.root.scale.setScalar(1 - under * 0.9);
      y = -under * 0.25;
    }
    const touching = s.motionKind === 'bump' && s.motionProgress < 0.8;
    this.walker.update(dt, { x: p.x, y, z, facing, stride, touch: touching ? 1 : 0, raise: s.lanternUp ? 1 : 0 });
    this.walls.update(dt);
    this.door.update(dt);
  }

  dispose(): void {
    this.offs.forEach((off) => off());
    this.stage.closeUp(null);
    this.stage.scene.remove(this.root);
    disposeTree(this.root);
  }
}
