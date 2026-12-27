import * as THREE from 'three';
import type { Cell } from '../core/grid';
import { fleeAt } from '../core/rules/flee';
import type { WalkerPose } from './walker';

/** The landing block in front of the first tile, where a scared walker ends up. */
const OUTSIDE = { y: -0.05, z: 0.62 };
const RETURN = 0.5;

/** Moves the walker through being scared out of the garden, and back in again. Timing: core/rules/flee.ts. */
export class Flee {
  /** The mark above the walker's head. */
  readonly mark = new THREE.Group();
  /** 0..1 how much the camera should look at the walker. */
  closeness = 0;
  private time = 0;
  private back = -1;
  private z = 0;

  constructor(private way: readonly Cell[], private from: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.04, 0.3, 16), mat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mat);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), mat);
    bar.position.y = 0.27;
    cap.position.y = 0.42;
    this.mark.add(bar, cap, dot);
    this.mark.visible = false;
  }

  /** The garden begins again: come back in. Returns false when the walker had not left yet. */
  comeBack(): boolean {
    this.mark.visible = false;
    this.closeness = 0;
    if (this.z < 0) return false;
    this.back = 0;
    return true;
  }

  get done(): boolean {
    return this.back >= RETURN;
  }

  update(dt: number): WalkerPose {
    if (this.back >= 0) {
      this.back += dt;
      return this.hop(1 - Math.min(1, this.back / RETURN), 'up', 0);
    }
    this.time += dt;
    const f = fleeAt(this.way, this.time);
    const pose: WalkerPose = { x: f.x, y: 0, z: -f.y, facing: f.dir, stride: 0, touch: 0, raise: 0, fright: 1 };
    this.closeness = f.stage === 'touch' || f.stage === 'jump' ? 1 : 0;
    this.mark.visible = f.stage === 'jump';
    switch (f.stage) {
      case 'touch': {
        // Caught in the middle of a step: finish it.
        const k = Math.min(1, f.k * 2);
        pose.x = THREE.MathUtils.lerp(this.from.x, pose.x, k);
        pose.z = THREE.MathUtils.lerp(this.from.z, pose.z, k);
        pose.fright = 0;
        pose.squash = Math.sin(f.k * Math.PI) * 0.22;
        break;
      }
      case 'jump': {
        // One high jump, then trembling.
        const up = Math.min(1, f.k / 0.55);
        pose.y = Math.sin(up * Math.PI) * 0.42;
        pose.squash = up < 1 ? -0.12 * Math.sin(up * Math.PI) : 0.05;
        this.mark.position.set(pose.x + 0.42, 0.95 + pose.y * 0.6, pose.z + 0.1);
        this.mark.scale.setScalar(Math.min(1, f.k * 7) * (1 + 0.25 * Math.max(0, 1 - f.k * 4)));
        break;
      }
      case 'run':
        pose.stride = (this.time * 7) % 1;
        pose.y = Math.sin(pose.stride * Math.PI) * 0.06;
        break;
      case 'hop':
        this.z = 0;
        return this.hop(f.k, 'down', 1);
      case 'rest':
        return this.hop(1, 'up', 0.35);
    }
    this.z = pose.z;
    return pose;
  }

  /** Between the first tile (0) and the landing outside (1), over the border. */
  private hop(k: number, facing: 'up' | 'down', fright: number): WalkerPose {
    const y = OUTSIDE.y * k + Math.sin(k * Math.PI) * 0.62;
    return { x: 0.5, y, z: -0.5 + (OUTSIDE.z + 0.5) * k, facing, stride: 0, touch: 0, raise: 0, fright };
  }
}
