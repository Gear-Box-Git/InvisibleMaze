import * as THREE from 'three';
import type { Dir } from '../core/grid';
import { haloTexture } from './door';

const ANGLE: Record<Dir, number> = { up: Math.PI, right: Math.PI / 2, down: 0, left: -Math.PI / 2 };

export interface WalkerPose {
  /** World position of the feet. */
  x: number;
  y: number;
  z: number;
  facing: Dir;
  /** Progress through a step, 0 when standing. */
  stride: number;
  /** 0..1 reach out to touch a wall. */
  touch: number;
  /** 0..1 lantern held high. */
  raise: number;
  /** 0..1 arms up, eyes wide, trembling. */
  fright?: number;
  /** Above 0 pressed flat, below 0 stretched. */
  squash?: number;
}

/** The small walker in a raincoat. Also used in blue for the lookout. Faces +z at rest. */
export class Walker {
  readonly root = new THREE.Group();
  readonly lantern = new THREE.Group();
  private body = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private mouth: THREE.Mesh;
  private boots: THREE.Mesh[] = [];
  private lampGlow: THREE.Sprite;
  private angle = Math.PI;
  private time = 0;
  private steps = 0;
  private lastStride = 0;
  private touch = 0;
  private raise = 0;
  private fright = 0;

  constructor(coat = '#ffc61a', glow = 0.1) {
    const cloth = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.42, emissive: coat, emissiveIntensity: glow, side: THREE.DoubleSide });
    const skin = new THREE.MeshLambertMaterial({ color: '#f3b48c' });
    const dark = new THREE.MeshStandardMaterial({ color: '#241f33', roughness: 0.4 });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // Coat: a bell with soft folds at the hem.
    const coatGeo = new THREE.LatheGeometry(
      [[0.265, 0], [0.27, 0.015], [0.25, 0.09], [0.205, 0.26], [0.165, 0.4], [0.125, 0.49], [0.001, 0.52]].map(([r, y]) => new THREE.Vector2(r, y)),
      40,
    );
    const p = coatGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * Math.sin(a * 7) * Math.max(0, 1 - p.getY(i) / 0.4);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    coatGeo.computeVertexNormals();
    add(this.body, coatGeo, cloth, 0, 0.1, 0);

    // Head: skin inside a round hood with a floppy tip.
    const head = new THREE.Group();
    head.position.y = 0.73;
    add(head, new THREE.SphereGeometry(0.17, 24, 18), skin, 0, 0, 0.055);
    const hood = add(head, new THREE.SphereGeometry(0.215, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.72), cloth);
    hood.rotation.x = -Math.PI / 2 - 0.02;
    hood.scale.set(1, 1, 1.02);
    const brim = add(head, new THREE.TorusGeometry(0.165, 0.03, 12, 32), cloth, 0, 0, 0.137);
    brim.scale.set(1, 1.04, 1);
    const tipGeo = new THREE.ConeGeometry(0.105, 0.24, 20, 6);
    const tp = tipGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      const k = (tp.getY(i) + 0.12) / 0.24;
      tp.setZ(i, tp.getZ(i) - k * k * 0.09);
    }
    tipGeo.computeVertexNormals();
    const tip = add(head, tipGeo, cloth, 0, 0.255, -0.07);
    tip.rotation.x = -0.35;
    for (const s of [-1, 1]) {
      const eye = add(head, new THREE.SphereGeometry(0.022, 10, 8), dark, s * 0.058, 0.0, 0.218);
      eye.scale.y = 1.25;
      this.eyes.push(eye);
      const cheek = add(head, new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshLambertMaterial({ color: '#ee8d76' }), s * 0.095, -0.05, 0.188);
      cheek.scale.z = 0.4;
    }
    this.mouth = add(head, new THREE.SphereGeometry(0.034, 14, 10), dark, 0, -0.1, 0.2);
    this.mouth.visible = false;
    this.body.add(head);

    // Arms hang from the shoulders. Rotating about x swings them forward.
    for (const [arm, s] of [[this.armL, 1], [this.armR, -1]] as const) {
      arm.position.set(s * 0.135, 0.545, 0);
      const sleeve = add(arm, new THREE.CapsuleGeometry(0.052, 0.17, 6, 14), cloth, s * 0.035, -0.115, 0);
      sleeve.rotation.z = s * 0.3;
      add(arm, new THREE.SphereGeometry(0.046, 12, 10), skin, s * 0.072, -0.225, 0);
      this.body.add(arm);
    }

    // Lantern in the right hand.
    const brass = new THREE.MeshLambertMaterial({ color: '#7a3d18' });
    add(this.lantern, new THREE.CylinderGeometry(0.03, 0.05, 0.035, 12), brass, 0, 0.035, 0);
    add(this.lantern, new THREE.CylinderGeometry(0.045, 0.045, 0.085, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), 0, -0.022, 0);
    add(this.lantern, new THREE.CylinderGeometry(0.052, 0.052, 0.022, 12), brass, 0, -0.072, 0);
    this.lampGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haloTexture(), color: '#fff0b8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }),
    );
    this.lantern.add(this.lampGlow);
    this.lantern.position.set(-0.085, -0.3, 0.03);
    this.armR.add(this.lantern);

    for (const s of [-1, 1]) {
      const boot = add(this.root, new THREE.SphereGeometry(0.08, 16, 12), dark, s * 0.09, 0.055, 0.03);
      boot.scale.set(0.95, 0.75, 1.3);
      this.boots.push(boot);
    }
    this.root.add(this.body);
  }

  set lanternVisible(v: boolean) {
    this.lantern.visible = v;
  }

  /** World position of the lantern's flame. */
  lanternWorld(out = new THREE.Vector3()): THREE.Vector3 {
    return this.lantern.getWorldPosition(out);
  }

  /** Jump straight to a direction without turning. */
  snap(facing: Dir): void {
    this.angle = ANGLE[facing];
  }

  update(dt: number, pose: WalkerPose): void {
    this.time += dt;
    this.root.position.set(pose.x, pose.y, pose.z);
    const turn = Math.atan2(Math.sin(ANGLE[pose.facing] - this.angle), Math.cos(ANGLE[pose.facing] - this.angle));
    this.angle += turn * Math.min(1, dt * 18);
    this.root.rotation.y = this.angle;

    if (pose.stride < this.lastStride) this.steps++;
    this.lastStride = pose.stride;
    const swing = Math.sin(pose.stride * Math.PI) * (this.steps % 2 ? 1 : -1);
    const bob = Math.sin(pose.stride * Math.PI) * 0.05;
    const breath = Math.sin(this.time * 2.2) * 0.006;
    this.body.position.y = bob + breath;
    this.body.rotation.set(pose.stride ? 0.06 : 0, 0, swing * 0.07);
    this.boots.forEach((b, i) => {
      const s = i ? 1 : -1;
      b.position.z = 0.03 + swing * s * 0.12;
      b.position.y = 0.055 + Math.max(0, swing * s) * 0.05;
    });

    this.touch += (pose.touch - this.touch) * Math.min(1, dt * 22);
    this.raise += (pose.raise - this.raise) * Math.min(1, dt * 14);
    this.armL.rotation.x = swing * 0.5 - this.touch * 1.75;
    this.armR.rotation.x = -0.75 - swing * 0.15 - this.raise * 1.75;

    this.fright += ((pose.fright ?? 0) - this.fright) * Math.min(1, dt * 20);
    const f = this.fright;
    const shiver = Math.sin(this.time * 55) * f;
    this.armL.rotation.x += (-2.7 + shiver * 0.16 - this.armL.rotation.x) * f;
    this.armR.rotation.x += (-2.7 - shiver * 0.16 - this.armR.rotation.x) * f;
    this.armL.rotation.z = f * 0.45;
    this.armR.rotation.z = -f * 0.45;
    this.body.rotation.z += shiver * 0.035;
    for (const eye of this.eyes) eye.scale.set(1 + f * 0.75, 1.25 + f * 1.05, 1);
    this.mouth.visible = f > 0.3;
    this.mouth.scale.set(f, f * 1.35, 0.5);
    const squash = pose.squash ?? 0;
    this.body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    this.lantern.rotation.x = -this.armR.rotation.x + Math.sin(this.time * 3) * 0.05;
    const flicker = 1 + Math.sin(this.time * 13) * 0.03;
    this.lampGlow.scale.setScalar((0.3 + this.raise * 0.75) * flicker);
    this.lampGlow.material.opacity = 0.3 + this.raise * 0.35;
  }
}
