import * as THREE from 'three';
import { Rng } from '../core/rng';
import { disposeTree } from './geometry';
import type { Stage } from './stage';
import { SUN, type Theme } from './themes';
import { Walker } from './walker';
import { buildSea, rockGeometry, SEA_LEVEL, treeGeometry } from './world';

/** Size of things on a map, where 1 is their size in a garden. */
export const SCALE = 0.36;
export const MAP_SEA = SEA_LEVEL * SCALE;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the garden maps and the world map share: sea, light, stepping stones, rocks, and the walker standing somewhere. */
export abstract class SeaMap {
  /** Called after each frame, for labels that must follow the picture. */
  onFrame: (() => void) | null = null;
  protected root = new THREE.Group();
  protected spots: THREE.Vector3[] = [];
  protected tall = false;
  protected walker: Walker | null = null;
  protected stand = new THREE.Vector3();
  protected time = 0;

  constructor(protected stage: Stage, protected theme: Theme) {
    stage.scene.background = new THREE.Color(theme.seaFar);
    stage.scene.add(this.root);
    stage.roomy = true;
  }

  /** Screen box of what stands at a spot, in CSS pixels. */
  abstract box(index: number): Box;
  /** Fill `root` for the current shape of the screen. */
  protected abstract build(): void;

  protected rebuild(): void {
    disposeTree(this.root);
    this.root.clear();
    this.walker = null;
    this.tall = this.stage.camera.aspect < 1;
    this.build();
  }

  protected boxAround(points: readonly THREE.Vector3[]): Box {
    const at = points.map((p) => this.stage.toScreen(p));
    const xs = at.map((p) => p.x);
    const ys = at.map((p) => p.y);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  }

  update(dt: number): void {
    if (this.tall !== this.stage.camera.aspect < 1) this.rebuild();
    this.time += dt;
    // A small hop now and then: "this way".
    const hop = Math.max(0, Math.sin(this.time * 2.2)) ** 8 * 0.12;
    this.walker?.update(dt, { x: this.stand.x, y: this.stand.y + hop, z: this.stand.z, facing: 'down', stride: 0, touch: 0, raise: 0 });
    this.onFrame?.();
  }

  dispose(): void {
    this.onFrame = null;
    this.stage.extraFrame = [];
    this.stage.roomy = false;
    this.stage.scene.remove(this.root);
    disposeTree(this.root);
  }

  /** Sun, sky and sea for a map of this width and depth. */
  protected addSea(mid: THREE.Vector3, reach: number): void {
    const { theme } = this;
    const sun = new THREE.DirectionalLight(theme.sun, theme.sunLevel);
    sun.position.copy(mid).addScaledVector(SUN, 30);
    sun.target.position.copy(mid);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 70 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    const sea = buildSea(theme, mid);
    sea.position.y = MAP_SEA;
    this.root.add(sun, sun.target, new THREE.HemisphereLight(theme.sky, theme.ground, theme.skyLevel), sea);
  }

  protected addWalker(at: THREE.Vector3, lantern: boolean, size = 0.72): void {
    this.stand.copy(at);
    this.walker = new Walker(undefined, this.theme.coatGlow);
    this.walker.lanternVisible = lantern;
    this.walker.snap('down');
    this.walker.root.scale.setScalar(size);
    this.root.add(this.walker.root);
  }

  /** Stepping stones along each of these lines, swinging out a little. */
  protected addStones(lines: readonly (readonly [THREE.Vector3, THREE.Vector3])[], color = this.theme.stone): void {
    const at: THREE.Vector3[] = [];
    for (const [a, b] of lines) {
      const n = Math.round(a.distanceTo(b) / 0.42);
      const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      for (let k = 1; k < n; k++) at.push(a.clone().lerp(b, k / n).addScaledVector(side, Math.sin((k / n) * Math.PI) * 0.35));
    }
    if (!at.length) return;
    const rng = new Rng(77);
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 9), new THREE.MeshLambertMaterial({ color, flatShading: true }), at.length);
    const o = new THREE.Object3D();
    at.forEach((p, i) => {
      o.position.set(p.x + rng.range(-0.05, 0.05), MAP_SEA + 0.03, p.z + rng.range(-0.05, 0.05));
      o.rotation.y = rng.range(0, 6);
      o.scale.set(rng.range(0.85, 1.2), 1, rng.range(0.85, 1.2));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  /** Up to `count` rocks, most with a tree, wherever `free` says there is room. */
  protected addRocks(seed: string, count: number, within: { left: number; right: number; back: number; front: number }, free: (p: THREE.Vector3) => boolean): void {
    const { theme } = this;
    const rng = new Rng(seed);
    const rockMat = new THREE.MeshLambertMaterial({ color: theme.rock, flatShading: true });
    const treeMats = [theme.tree, ...(theme.trees ?? [])].map((color) => new THREE.MeshLambertMaterial({ color }));
    const trunkMat = new THREE.MeshLambertMaterial({ color: theme.trunk });
    const put: THREE.Vector3[] = [];
    for (let i = 0; i < 400 && put.length < count; i++) {
      const p = new THREE.Vector3(rng.range(within.left, within.right), MAP_SEA, rng.range(within.back, within.front));
      const size = rng.range(0.4, 0.75);
      if (!free(p) || put.some((q) => q.distanceTo(p) < 2)) continue;
      put.push(p);
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(p.x, p.y + y, p.z);
        m.castShadow = m.receiveShadow = true;
        this.root.add(m);
        return m;
      };
      const rock = add(rockGeometry(rng), rockMat, 0);
      rock.scale.set(size, size * 0.8, size);
      if (rng.next() < 0.25) continue;
      add(new THREE.CylinderGeometry(0.045, 0.06, 0.4, 8), trunkMat, size * 0.72 + 0.08);
      add(treeGeometry(rng.range(1.5, 2.1)), treeMats[put.length % treeMats.length]!, size * 0.72 + 0.2).scale.set(0.72, 1, 0.72);
    }
  }

  protected near(p: THREE.Vector3, lines: readonly (readonly [THREE.Vector3, THREE.Vector3])[], distance: number): boolean {
    const flat = new THREE.Vector3(p.x, 0, p.z);
    return lines.some(([a, b]) => new THREE.Line3(a, b).closestPointToPoint(flat, true, new THREE.Vector3()).distanceTo(flat) < distance);
  }
}
