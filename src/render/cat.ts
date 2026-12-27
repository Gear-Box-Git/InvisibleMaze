import * as THREE from 'three';
import { WALL_HEIGHT } from './walls';

const PRINTS = 160;

export interface CatPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** 0..1: legs moving. */
  walk: number;
  /** 0..1: stretched out in a jump. */
  leap: number;
}

/** A slim plum-coloured cat. Looks along +z at rest. */
export class CatModel {
  readonly root = new THREE.Group();
  private legs: THREE.Group[] = [];
  private tail: THREE.Group[] = [];
  private head = new THREE.Group();
  private time = 0;

  constructor() {
    const fur = new THREE.MeshLambertMaterial({ color: '#4b2d52' });
    const pale = new THREE.MeshLambertMaterial({ color: '#ffe9d2' });
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd34a' });
    const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      to.add(m);
      return m;
    };
    const body = add(this.root, new THREE.CapsuleGeometry(0.085, 0.24, 8, 16), fur, 0, 0.22, 0);
    body.rotation.x = Math.PI / 2;
    this.head.position.set(0, 0.32, 0.22);
    this.root.add(this.head);
    add(this.head, new THREE.SphereGeometry(0.105, 20, 16), fur, 0, 0, 0).scale.set(1.08, 0.95, 0.95);
    add(this.head, new THREE.SphereGeometry(0.045, 12, 10), pale, 0, -0.035, 0.08).scale.set(1.1, 0.75, 0.8);
    for (const s of [-1, 1]) {
      add(this.head, new THREE.ConeGeometry(0.045, 0.1, 4), fur, s * 0.062, 0.105, -0.005).rotation.z = -s * 0.15;
      add(this.head, new THREE.SphereGeometry(0.02, 10, 8), gold, s * 0.045, 0.015, 0.09);
      for (const z of [0.12, -0.13]) {
        const leg = new THREE.Group();
        leg.position.set(s * 0.05, 0.2, z);
        add(leg, new THREE.CapsuleGeometry(0.026, 0.12, 4, 8), fur, 0, -0.1, 0);
        add(leg, new THREE.SphereGeometry(0.03, 8, 6), pale, 0, -0.175, 0.01);
        this.legs.push(leg);
        this.root.add(leg);
      }
    }
    let at: THREE.Object3D = this.root;
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      g.position.set(0, i ? 0.085 : 0.26, i ? 0 : -0.19);
      add(g, new THREE.CapsuleGeometry(0.026 - i * 0.002, 0.075, 4, 8), i === 4 ? pale : fur, 0, 0.04, 0);
      at.add(g);
      this.tail.push(g);
      at = g;
    }
    this.root.scale.setScalar(1.25);
  }

  update(dt: number, p: CatPose): void {
    this.time += dt;
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.set(0, p.heading, 0);
    this.legs.forEach((l, i) => {
      const step = Math.sin(this.time * 11 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * p.walk;
      l.rotation.x = step * (1 - p.leap) + p.leap * (i % 2 ? 0.9 : -0.9);
    });
    this.tail.forEach((t, i) => {
      t.rotation.x = i ? 0.2 * Math.cos(this.time * 1.7 + i * 0.6) : -0.65 - p.leap * 0.7;
      t.rotation.z = Math.sin(this.time * 2 + i * 0.7) * 0.12;
    });
    this.head.rotation.y = Math.sin(this.time * 0.8) * 0.3;
  }
}

/** Golden paw prints on the tops of the walls. They fade one after another. */
export class PawPrints {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private born = new Float32Array(PRINTS).fill(-1e9);
  private at: THREE.Vector3[] = Array.from({ length: PRINTS }, () => new THREE.Vector3());
  private next = 0;
  private time = 0;

  constructor(private life: number) {
    const geo = new THREE.CircleGeometry(0.052, 14);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffd34a' }), PRINTS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  put(x: number, z: number): void {
    const i = this.next++ % PRINTS;
    this.at[i]!.set(x, WALL_HEIGHT + 0.012, z);
    this.born[i] = this.time;
  }

  clear(): void {
    this.born.fill(-1e9);
  }

  update(dt: number): void {
    this.time += dt;
    const m = new THREE.Matrix4();
    for (let i = 0; i < PRINTS; i++) {
      const age = this.time - this.born[i]!;
      const k = Math.min(1, age * 8) * Math.min(1, Math.max(0, (this.life - age) / 1.2));
      m.makeScale(k, 1, k).setPosition(this.at[i]!);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
