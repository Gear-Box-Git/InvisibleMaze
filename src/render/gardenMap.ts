import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { Chapter, GardenSpec } from '../core/spec';
import { Door } from './door';
import { disposeTree, roundedBox } from './geometry';
import type { Stage } from './stage';
import { SUN, type Theme, THEMES } from './themes';
import { Walker } from './walker';
import { buildSea, rockGeometry, SEA_LEVEL, treeGeometry } from './world';

/** Size of a garden's tile on the map, where 1 is a tile you walk on. */
const SCALE = 0.36;

export interface MapState {
  open(g: GardenSpec): boolean;
  finished(g: GardenSpec): boolean;
  /** Where the walker stands, if it is in this chapter. */
  here: GardenSpec;
}

/**
 * Where gardens sit: left to right on wide screens, front to back on tall ones. x right, z towards the viewer.
 * The camera looks from the left, so on tall screens the path leans right to run straight up the picture.
 */
const LAYOUT = {
  wide: [[0, 0], [3.2, -3.6], [6.3, -0.4], [10.1, -4.4], [13.3, -0.8]],
  tall: [[-1.3, 0], [2.7, -3], [1.1, -6.6], [5.2, -9.8], [3.6, -13.4]],
} as const;
/** Depth to keep clear in front of a garden for its label, and in front of the first ones for the chapter buttons. */
const LABEL = { wide: 1.5, tall: 1.4 };

/** One chapter as small gardens in the sea, joined by stepping stones. Closed gardens have no tiles and no door yet. */
export class GardenMap {
  /** Called after each frame, for labels that must follow the picture. */
  onFrame: (() => void) | null = null;
  private root = new THREE.Group();
  private doors: Door[] = [];
  private walker: Walker | null = null;
  private stand = new THREE.Vector3();
  private spots: THREE.Vector3[] = [];
  private tall: boolean | null = null;
  private time = 0;
  private theme: Theme;

  constructor(private stage: Stage, readonly chapter: Chapter, private state: MapState) {
    this.theme = THEMES[chapter.gardens[0]!.theme];
    stage.scene.background = new THREE.Color(this.theme.seaFar);
    stage.scene.add(this.root);
    this.build();
    stage.playIntro();
  }

  /** Screen box of a garden, in CSS pixels. */
  box(index: number): { left: number; top: number; right: number; bottom: number } {
    const g = this.chapter.gardens[index]!;
    const c = this.spots[index]!;
    const w = (g.width * SCALE) / 2 + 0.25;
    const h = (g.height * SCALE) / 2 + 0.25;
    const pts = [[-w, -h, 0], [w, -h, 0], [-w, h, 0], [w, h, 0], [-w, h, SEA_LEVEL * SCALE], [w, h, SEA_LEVEL * SCALE], [w - 0.3, -h, 0.5]].map(([x, z, y]) =>
      this.stage.toScreen(new THREE.Vector3(c.x + x!, y!, c.z + z!)),
    );
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  }

  update(dt: number): void {
    if (this.tall !== this.stage.camera.aspect < 1) this.build();
    this.time += dt;
    for (const d of this.doors) d.update(dt);
    // A small hop now and then: "this way".
    const hop = Math.max(0, Math.sin(this.time * 2.2)) ** 8 * 0.12;
    this.walker?.update(dt, { x: this.stand.x, y: this.stand.y + hop, z: this.stand.z, facing: 'down', stride: 0, touch: 0, raise: 0 });
    this.onFrame?.();
  }

  dispose(): void {
    this.onFrame = null;
    this.stage.extraFrame = [];
    this.stage.scene.remove(this.root);
    disposeTree(this.root);
  }

  private build(): void {
    disposeTree(this.root);
    this.root.clear();
    this.doors = [];
    this.walker = null;
    const theme = this.theme;
    this.tall = this.stage.camera.aspect < 1;
    const shape = this.tall ? 'tall' : 'wide';
    const spots = LAYOUT[shape];
    const gardens = this.chapter.gardens;
    // Fewer than five gardens: spread them over the same path.
    this.spots = gardens.map((_, i) => {
      const t = gardens.length > 1 ? (i / (gardens.length - 1)) * (spots.length - 1) : 0;
      const a = spots[Math.floor(t)]!;
      const b = spots[Math.min(spots.length - 1, Math.floor(t) + 1)]!;
      const zig = spots[Math.min(i, spots.length - 1)]!;
      const k = t % 1;
      const x = a[0] + (b[0] - a[0]) * k;
      const z = a[1] + (b[1] - a[1]) * k;
      return this.tall ? new THREE.Vector3(zig[0], 0, z) : new THREE.Vector3(x, 0, zig[1]);
    });

    const w = Math.max(...spots.map((s) => s[0]));
    const h = -Math.min(...spots.map((s) => s[1]));
    this.stage.extraFrame = this.spots.flatMap((s, i) => {
      const x = (gardens[i]!.width * SCALE) / 2 + 0.3;
      const z = (gardens[i]!.height * SCALE) / 2 + 0.3;
      return [
        new THREE.Vector3(s.x - x, 0, s.z - z),
        new THREE.Vector3(s.x + x, 0.7, s.z - z),
        new THREE.Vector3(s.x - x, 0, s.z + z + LABEL[shape]),
        new THREE.Vector3(s.x + x, 0, s.z + z + LABEL[shape]),
      ];
    });
    // On tall screens the heading lies over the far end.
    if (this.tall) this.stage.extraFrame.push(this.spots.at(-1)!.clone().add(new THREE.Vector3(0.6, 0, -3)));
    this.stage.frameGarden(0, 0);

    const mid = new THREE.Vector3(w / 2, 0, -h / 2);
    const sun = new THREE.DirectionalLight(theme.sun, theme.sunLevel);
    sun.position.copy(mid).addScaledVector(SUN, 30);
    sun.target.position.copy(mid);
    sun.castShadow = true;
    const reach = Math.max(w, h) / 2 + 5;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 70 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    const sea = buildSea(theme, mid);
    sea.position.y = SEA_LEVEL * SCALE;
    this.root.add(sun, sun.target, new THREE.HemisphereLight(theme.sky, theme.ground, theme.skyLevel), sea);

    gardens.forEach((g, i) => this.addGarden(g, this.spots[i]!));
    this.addStones();
    this.addIslands(w, h);

    const here = gardens.findIndex((g) => g.id === this.state.here.id);
    if (here >= 0) {
      const g = gardens[here]!;
      this.stand.set(this.spots[here]!.x, 0, this.spots[here]!.z + (g.height % 2 ? 0 : SCALE / 2));
      this.walker = new Walker(undefined, theme.coatGlow);
      this.walker.lanternVisible = g.lights > 0;
      this.walker.snap('down');
      this.walker.root.scale.setScalar(0.72);
      this.root.add(this.walker.root);
    }
  }

  private addGarden(g: GardenSpec, at: THREE.Vector3): void {
    const { theme } = this;
    const open = this.state.open(g);
    const group = new THREE.Group();
    group.scale.setScalar(SCALE);
    group.position.set(at.x - (g.width * SCALE) / 2, 0, at.z + (g.height * SCALE) / 2);
    this.root.add(group);
    const { width: w, height: h } = g;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    };
    const stone = new THREE.MeshLambertMaterial({ color: theme.stone });
    const b = 0.42;
    add(roundedBox(w + b * 2, 0.9, b, 0.08), stone, w / 2, -0.2, b / 2);
    add(roundedBox(w + b * 2, 0.9, b, 0.08), stone, w / 2, -0.2, -h - b / 2);
    add(roundedBox(b, 0.9, h, 0.08), stone, -b / 2, -0.2, -h / 2);
    add(roundedBox(b, 0.9, h, 0.08), stone, w + b / 2, -0.2, -h / 2);
    add(roundedBox(w + 1.7, 1.2, h + 1.7, 0.1), stone, w / 2, -0.95, -h / 2);
    const floor = new THREE.MeshLambertMaterial({ color: open ? theme.grout : theme.rock });
    add(new THREE.BoxGeometry(w, 0.1, h), floor, w / 2, open ? -0.09 : -0.2, -h / 2);
    if (!open) return;

    const rng = new Rng(w * 31 + h);
    const tiles = new THREE.InstancedMesh(roundedBox(0.95, 0.2, 0.95, 0.05), new THREE.MeshLambertMaterial(), w * h);
    const base = new THREE.Color(theme.tile);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < w * h; i++) {
      tiles.setMatrixAt(i, m4.makeTranslation((i % w) + 0.5, -0.1, -(Math.floor(i / w) + 0.5)));
      tiles.setColorAt(i, base.clone().multiplyScalar(1 + rng.range(-1, 1) * theme.tileVariation));
    }
    tiles.receiveShadow = true;
    group.add(tiles);
    // Taller than in the garden, to read at this size. Its lamp is left out: five of them would cost too much.
    const door = new Door(w, h, theme);
    door.root.scale.setScalar(1.35);
    door.root.position.x = w - 0.7;
    for (const lamp of door.root.children.filter((o) => o instanceof THREE.PointLight)) door.root.remove(lamp);
    group.add(door.root);
    this.doors.push(door);
  }

  /** Stepping stones from garden to garden, and in from the last chapter and out to the next. */
  private addStones(): void {
    const s = this.spots;
    const along = this.tall ? new THREE.Vector3(1.2, 0, -5) : new THREE.Vector3(5, 0, -1.2);
    const pts = [s[0]!.clone().sub(along), ...s, s.at(-1)!.clone().add(along)];
    const at: THREE.Vector3[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const n = Math.round(a.distanceTo(b) / 0.42);
      const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      for (let k = 1; k < n; k++) at.push(a.clone().lerp(b, k / n).addScaledVector(side, Math.sin((k / n) * Math.PI) * 0.35));
    }
    const rng = new Rng(77);
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 9), new THREE.MeshLambertMaterial({ color: this.theme.stone, flatShading: true }), at.length);
    const o = new THREE.Object3D();
    at.forEach((p, i) => {
      o.position.set(p.x + rng.range(-0.05, 0.05), SEA_LEVEL * SCALE + 0.03, p.z + rng.range(-0.05, 0.05));
      o.rotation.y = rng.range(0, 6);
      o.scale.set(rng.range(0.85, 1.2), 1, rng.range(0.85, 1.2));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  /** Rocks and trees wherever they hide neither a garden nor its label. */
  private addIslands(w: number, h: number): void {
    const { theme } = this;
    const rng = new Rng(`map-${this.chapter.id}`);
    const rockMat = new THREE.MeshLambertMaterial({ color: theme.rock, flatShading: true });
    const treeMat = new THREE.MeshLambertMaterial({ color: theme.tree });
    const trunkMat = new THREE.MeshLambertMaterial({ color: theme.trunk });
    const put: THREE.Vector3[] = [];
    for (let i = 0; i < 400 && put.length < 26; i++) {
      const p = new THREE.Vector3(rng.range(-6, w + 7), SEA_LEVEL * SCALE, rng.range(-h - 9, 3.5));
      const size = rng.range(0.4, 0.75);
      // A garden needs room around it, and more in front, where its label hangs and trees would rise over it.
      if (this.spots.some((s) => Math.abs(p.x - s.x) < 2.5 && p.z - s.z > -2.2 && p.z - s.z < 3.6)) continue;
      if (this.nearPath(p) || put.some((q) => q.distanceTo(p) < 2)) continue;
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
      add(treeGeometry(rng.range(1.5, 2.1)), treeMat, size * 0.72 + 0.2).scale.set(0.72, 1, 0.72);
    }
  }

  private nearPath(p: THREE.Vector3): boolean {
    const flat = new THREE.Vector3(p.x, 0, p.z);
    return this.spots.some((a, i) => {
      const b = this.spots[i + 1];
      return !!b && new THREE.Line3(a, b).closestPointToPoint(flat, true, new THREE.Vector3()).distanceTo(flat) < 1.4;
    });
  }
}
